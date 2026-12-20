import {
  COOP_PLOT_HALF_WIDTH,
  COOP_YARD_ROAM,
  distanceBetween,
  FARM_LAYOUT,
  getCoopFrontPoint,
  getDerivedStats,
  WEASEL_DIG_SECONDS,
  WEASEL_FLEE_SPEED,
  WEASEL_GRAB_SECONDS,
  WEASEL_MAX_ACTIVE,
  WEASEL_MAX_INTERVAL,
  WEASEL_MIN_INTERVAL,
  WEASEL_RETREAT_SECONDS,
  WEASEL_SPEED,
} from '../config';
import { nextRandom } from '../rng';
import type { GameState, SimulationEvent, Vec2, WeaselState } from '../types';
import { isNight } from './day-cycle';

const REACH_COOP_DISTANCE = 0.3;
/** Legacy above-ground weasels retreat up toward the cornfield edge. */
const EXIT_Z = FARM_LAYOUT.cornfield.maxZ - 0.5;

function randomValue(state: GameState): number {
  const result = nextRandom(state.rngState);
  state.rngState = result.seed;
  return result.value;
}

function randomBetween(state: GameState, min: number, max: number): number {
  return min + (max - min) * randomValue(state);
}

function scheduleNextWeasel(state: GameState): void {
  const multiplier = getDerivedStats(state.upgrades).weaselIntervalMultiplier;
  state.nextWeaselTimer = randomBetween(
    state,
    WEASEL_MIN_INTERVAL * multiplier,
    WEASEL_MAX_INTERVAL * multiplier,
  );
}

function pickTargetCoop(state: GameState): number {
  const candidates: number[] = [];
  state.coops.forEach((coop, index) => {
    if (coop.unlocked && coop.hens > 0) {
      candidates.push(index);
    }
  });
  if (candidates.length === 0) {
    return -1;
  }
  const pick = Math.min(
    candidates.length - 1,
    Math.floor(randomValue(state) * candidates.length),
  );
  return candidates[pick] ?? -1;
}

/**
 * Picks the yard spot where the weasel breaks through the turf: somewhere a
 * hen actually walks (`COOP_YARD_ROAM`, local to the coop) so it surfaces
 * right under the flock.
 */
function pickBurrowPoint(
  state: GameState,
  coop: { x: number; z: number },
): Vec2 {
  const jitterX = randomBetween(
    state,
    COOP_YARD_ROAM.minX + 0.25,
    COOP_YARD_ROAM.maxX - 0.25,
  );
  const jitterZ = randomBetween(
    state,
    COOP_YARD_ROAM.minZ + 0.15,
    COOP_YARD_ROAM.maxZ - 0.15,
  );
  // The yard model is drawn around the coop's yard center (x,z).
  return { x: coop.x + jitterX, z: coop.z + jitterZ };
}

function spawnWeasel(state: GameState, coopIndex: number): void {
  const coop = state.coops[coopIndex];
  if (!coop) {
    return;
  }
  const burrow = pickBurrowPoint(state, coop);
  const weasel: WeaselState = {
    id: state.nextWeaselId,
    x: burrow.x,
    z: burrow.z,
    // Face the coop house (up-yard) while climbing out.
    facing: Math.atan2(coop.x - burrow.x, coop.z - burrow.z),
    phase: 'digging',
    targetCoop: coopIndex,
    phaseTimer: 0,
    targetHen: Math.floor(randomValue(state) * Math.max(1, coop.hens)),
    ate: false,
  };
  state.nextWeaselId += 1;
  state.weasels.push(weasel);
}

function updateSpawns(state: GameState, dt: number): void {
  if (!isNight(state.elapsed)) {
    // Weasels are nocturnal: no new raids during the day. Keep a short timer
    // so the first night produces a raid soon after dark.
    state.nextWeaselTimer = Math.min(state.nextWeaselTimer, 0.5);
    return;
  }
  state.nextWeaselTimer -= dt;
  if (state.nextWeaselTimer > 0) {
    return;
  }
  scheduleNextWeasel(state);
  if (state.weasels.length >= WEASEL_MAX_ACTIVE) {
    return;
  }
  const target = pickTargetCoop(state);
  if (target >= 0) {
    spawnWeasel(state, target);
  }
}

function finishRaid(weasel: WeaselState): void {
  weasel.phase = 'retreating';
  weasel.phaseTimer = 0;
}

function eatHen(
  state: GameState,
  weasel: WeaselState,
  events: SimulationEvent[],
): void {
  if (weasel.ate) {
    return;
  }
  if (state.cheats.godMode) {
    return;
  }
  const coop = state.coops[weasel.targetCoop];
  const protectedHens = getDerivedStats(state.upgrades).weaselProtectedHens;
  if (coop?.unlocked && coop.hens > protectedHens) {
    coop.hens -= 1;
    state.stats.chickensLost += 1;
    weasel.ate = true;
    events.push({
      type: 'weasel-ate',
      coopIndex: weasel.targetCoop,
      x: weasel.x,
      z: weasel.z,
      hensLeft: coop.hens,
    });
  }
}

function stepBurrowRaid(
  state: GameState,
  weasel: WeaselState,
  dt: number,
  events: SimulationEvent[],
): void {
  weasel.phaseTimer += dt;
  if (weasel.phase === 'digging') {
    // Abort if the coop was emptied or lost its hens while the hole opens.
    const coop = state.coops[weasel.targetCoop];
    if (!coop?.unlocked || coop.hens <= 0) {
      finishRaid(weasel);
      return;
    }
    if (weasel.phaseTimer >= WEASEL_DIG_SECONDS) {
      weasel.phase = 'grabbing';
      weasel.phaseTimer = 0;
    }
    return;
  }
  if (weasel.phase === 'grabbing') {
    if (weasel.phaseTimer >= WEASEL_GRAB_SECONDS) {
      // The hen vanishes into the hole once the pull-down finishes.
      eatHen(state, weasel, events);
      finishRaid(weasel);
    }
  }
}

function moveWeaselToward(
  weasel: WeaselState,
  target: { x: number; z: number },
  speed: number,
  dt: number,
): boolean {
  const deltaX = target.x - weasel.x;
  const deltaZ = target.z - weasel.z;
  const distance = Math.hypot(deltaX, deltaZ);
  const step = speed * dt;
  if (distance > 0.001) {
    weasel.facing = Math.atan2(deltaX, deltaZ);
  }
  if (distance <= step || distance < 0.001) {
    weasel.x = target.x;
    weasel.z = target.z;
    return true;
  }
  weasel.x += (deltaX / distance) * step;
  weasel.z += (deltaZ / distance) * step;
  return false;
}

interface LegacyContext {
  state: GameState;
  weasel: WeaselState;
  coop: { x: number; z: number };
  dt: number;
  events: SimulationEvent[];
}

/**
 * Pre-burrow saves may contain weasels that were already above ground. Finish
 * their raid exactly like before so loading a save mid-raid stays consistent.
 */
function stepLegacyApproach({
  state,
  weasel,
  coop,
  dt,
  events,
}: LegacyContext): void {
  const front = getCoopFrontPoint(coop);
  const side = coop.x > 6 ? -1 : 1;
  const sideWaypoint = {
    x: coop.x + side * (COOP_PLOT_HALF_WIDTH + 0.63),
    z: coop.z,
  };
  const target = weasel.z < coop.z - 0.4 ? sideWaypoint : front;
  const arrived = moveWeaselToward(weasel, target, WEASEL_SPEED, dt);
  if (
    target === front &&
    (arrived || distanceBetween(weasel, front) <= REACH_COOP_DISTANCE)
  ) {
    eatHen(state, weasel, events);
    weasel.phase = 'fleeing';
  }
}

function updateWeasel(
  state: GameState,
  weasel: WeaselState,
  dt: number,
  events: SimulationEvent[],
): boolean {
  const coop = state.coops[weasel.targetCoop];
  if (weasel.phase === 'digging' || weasel.phase === 'grabbing') {
    if (!coop?.unlocked || coop.hens <= 0) {
      finishRaid(weasel);
    } else {
      stepBurrowRaid(state, weasel, dt, events);
      return true;
    }
  }
  if (weasel.phase === 'retreating') {
    stepBurrowRaid(state, weasel, dt, events);
    return weasel.phaseTimer < WEASEL_RETREAT_SECONDS;
  }
  if (weasel.phase === 'approaching') {
    if (!coop?.unlocked || coop.hens <= 0) {
      weasel.phase = 'fleeing';
    } else {
      stepLegacyApproach({ state, weasel, coop, dt, events });
      return true;
    }
  }
  const exit = { x: weasel.x, z: EXIT_Z };
  moveWeaselToward(weasel, exit, WEASEL_FLEE_SPEED, dt);
  return weasel.z > EXIT_Z + 0.01;
}

/**
 * Advances weasel raids: at night a weasel digs a hole under a random occupied
 * coop, surfaces, grabs a hen and drags it underground before retreating.
 */
export function updateWeasels(
  state: GameState,
  dt: number,
  events: SimulationEvent[],
): void {
  updateSpawns(state, dt);
  const night = isNight(state.elapsed);
  if (!night) {
    // Dawn aborts any burrow raid before it can grab a hen.
    for (const weasel of state.weasels) {
      if (weasel.phase === 'digging' || weasel.phase === 'approaching') {
        finishRaid(weasel);
      }
    }
  }
  state.weasels = state.weasels.filter((weasel) =>
    updateWeasel(state, weasel, dt, events),
  );
}
