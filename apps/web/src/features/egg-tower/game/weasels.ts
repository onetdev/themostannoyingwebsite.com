import {
  COOP_PLOT_HALF_WIDTH,
  distanceBetween,
  FARM_LAYOUT,
  getCoopFrontPoint,
  WEASEL_FLEE_SPEED,
  WEASEL_MAX_ACTIVE,
  WEASEL_MAX_INTERVAL,
  WEASEL_MIN_INTERVAL,
  WEASEL_SPEED,
} from './config';
import { isNight } from './day-cycle';
import { nextRandom } from './rng';
import type { GameState, SimulationEvent, WeaselState } from './types';

const REACH_COOP_DISTANCE = 0.3;
const EXIT_Z = FARM_LAYOUT.cornfield.maxZ - 0.5;
const SPAWN_Z = FARM_LAYOUT.cornfield.maxZ + 0.4;

function randomValue(state: GameState): number {
  const result = nextRandom(state.rngState);
  state.rngState = result.seed;
  return result.value;
}

function randomBetween(state: GameState, min: number, max: number): number {
  return min + (max - min) * randomValue(state);
}

function scheduleNextWeasel(state: GameState): void {
  state.nextWeaselTimer = randomBetween(
    state,
    WEASEL_MIN_INTERVAL,
    WEASEL_MAX_INTERVAL,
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

function spawnWeasel(state: GameState, coopIndex: number): void {
  const coop = state.coops[coopIndex];
  if (!coop) {
    return;
  }
  const offset = randomBetween(state, -2.2, 2.2);
  const weasel: WeaselState = {
    id: state.nextWeaselId,
    x: Math.min(Math.max(coop.x + offset, -10), 10),
    z: SPAWN_Z,
    facing: 0,
    phase: 'approaching',
    targetCoop: coopIndex,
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

function eatHen(
  state: GameState,
  weasel: WeaselState,
  events: SimulationEvent[],
): void {
  if (state.cheats.godMode) {
    weasel.phase = 'fleeing';
    return;
  }
  const coop = state.coops[weasel.targetCoop];
  if (coop?.unlocked && coop.hens > 2) {
    coop.hens -= 1;
    state.stats.chickensLost += 1;
    events.push({
      type: 'weasel-ate',
      coopIndex: weasel.targetCoop,
      x: coop.x,
      z: coop.z,
      hensLeft: coop.hens,
    });
  }
  weasel.phase = 'fleeing';
}

interface ApproachContext {
  state: GameState;
  weasel: WeaselState;
  coop: { x: number; z: number };
  dt: number;
  events: SimulationEvent[];
}

function stepApproach({
  state,
  weasel,
  coop,
  dt,
  events,
}: ApproachContext): void {
  const front = getCoopFrontPoint(coop);
  const side = coop.x > 6 ? -1 : 1;
  const sideWaypoint = {
    x: coop.x + side * (COOP_PLOT_HALF_WIDTH + 0.63),
    z: coop.z + 0.5,
  };
  const target = weasel.z < coop.z - 0.4 ? sideWaypoint : front;
  const arrived = moveWeaselToward(weasel, target, WEASEL_SPEED, dt);
  if (
    target === front &&
    (arrived || distanceBetween(weasel, front) <= REACH_COOP_DISTANCE)
  ) {
    eatHen(state, weasel, events);
  }
}

function updateWeasel(
  state: GameState,
  weasel: WeaselState,
  dt: number,
  events: SimulationEvent[],
): boolean {
  const coop = state.coops[weasel.targetCoop];
  if (weasel.phase === 'approaching') {
    if (!coop?.unlocked || coop.hens <= 0) {
      weasel.phase = 'fleeing';
    } else {
      stepApproach({ state, weasel, coop, dt, events });
      return true;
    }
  }
  const exit = { x: weasel.x, z: EXIT_Z };
  moveWeaselToward(weasel, exit, WEASEL_FLEE_SPEED, dt);
  return weasel.z > EXIT_Z + 0.01;
}

/**
 * Advances weasel raids: occasionally one sneaks out of the cornfield, eats a
 * hen in a random occupied coop and runs back north.
 */
export function updateWeasels(
  state: GameState,
  dt: number,
  events: SimulationEvent[],
): void {
  updateSpawns(state, dt);
  const night = isNight(state.elapsed);
  if (!night) {
    // Dawn sends any raiding weasel running back to the cornfield.
    for (const weasel of state.weasels) {
      if (weasel.phase === 'approaching') {
        weasel.phase = 'fleeing';
      }
    }
  }
  state.weasels = state.weasels.filter((weasel) =>
    updateWeasel(state, weasel, dt, events),
  );
}
