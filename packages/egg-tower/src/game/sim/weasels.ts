import { simulationConfig, weaselsConfig } from '#/config';
import { isNight } from '#/game/clock';
import { distanceBetween, getDerivedStats } from '#/game/derived-stats';
import { COOP_YARD_ROAM } from '#/game/layout/positions';
import { nextRandomBetween, nextRandomValue } from '#/game/rng';
import type {
  GameState,
  SimulationEvent,
  Vec2,
  WeaselState,
} from '#/game/types';
import { isDogActive } from './dog';
import { transitionWeaselPhase } from './state-machine/weasel-phase';

/**
 * True while the farm dog is close enough to a coop to scare weasels off it.
 * The dog has to be bought and physically standing within the deter radius.
 */
export function isCoopDeterredByDog(
  state: Pick<GameState, 'purchases' | 'dog'>,
  coop: { x: number; z: number },
): boolean {
  if (!isDogActive(state)) {
    return false;
  }
  return (
    distanceBetween(state.dog, coop) <= simulationConfig.dog.weaselDeterRadius
  );
}

function scheduleNextWeasel(state: GameState): void {
  const multiplier = getDerivedStats(state.purchases).weaselIntervalMultiplier;
  state.nextWeaselTimer = nextRandomBetween(
    state,
    weaselsConfig.minIntervalSeconds * multiplier,
    weaselsConfig.maxIntervalSeconds * multiplier,
  );
}

function pickTargetCoop(state: GameState): number {
  const protectedHens = getDerivedStats(state.purchases).weaselProtectedHens;
  const candidates: number[] = [];
  state.coops.forEach((coop, index) => {
    if (
      coop.unlocked &&
      coop.hens > protectedHens &&
      !isCoopDeterredByDog(state, coop)
    ) {
      candidates.push(index);
    }
  });
  if (candidates.length === 0) {
    return -1;
  }
  const pick = Math.min(
    candidates.length - 1,
    Math.floor(nextRandomValue(state) * candidates.length),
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
  const jitterX = nextRandomBetween(
    state,
    COOP_YARD_ROAM.minX + 0.25,
    COOP_YARD_ROAM.maxX - 0.25,
  );
  const jitterZ = nextRandomBetween(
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
    targetHen: Math.floor(nextRandomValue(state) * Math.max(1, coop.hens)),
    ate: false,
  };
  state.nextWeaselId += 1;
  state.weasels.push(weasel);
}

function updateSpawns(state: GameState, dt: number): void {
  if (!isNight(state.timeOfDay, state.cheats.timeOverride)) {
    // Weasels are nocturnal: no new raids during the day. Only a fresh save
    // (no raid spawned yet) keeps the first night's raid soon after dark;
    // afterwards the scheduled timer survives the day untouched so the
    // guard-dog interval multiplier is not reset every night.
    if (state.nextWeaselId === 1) {
      state.nextWeaselTimer = Math.min(state.nextWeaselTimer, 0.5);
    }
    return;
  }
  state.nextWeaselTimer -= dt;
  if (state.nextWeaselTimer > 0) {
    return;
  }
  scheduleNextWeasel(state);
  if (state.weasels.length >= weaselsConfig.maxActive) {
    return;
  }
  const target = pickTargetCoop(state);
  if (target >= 0) {
    spawnWeasel(state, target);
  }
}

function finishRaid(weasel: WeaselState): void {
  weasel.phase = transitionWeaselPhase(weasel.phase, 'ABORT');
  weasel.phaseTimer = 0;
}

function protectedHenCount(state: GameState): number {
  return getDerivedStats(state.purchases).weaselProtectedHens;
}

function canEatFromCoop(state: GameState, coopIndex: number): boolean {
  const coop = state.coops[coopIndex];
  if (!coop?.unlocked || coop.hens <= protectedHenCount(state)) {
    return false;
  }
  return !isCoopDeterredByDog(state, coop);
}

function eatHen(
  state: GameState,
  weasel: WeaselState,
  events: SimulationEvent[],
): void {
  if (weasel.ate || state.cheats.godMode) {
    return;
  }
  const coop = state.coops[weasel.targetCoop];
  const protectedHens = protectedHenCount(state);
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
    if (weasel.phaseTimer >= weaselsConfig.digSeconds) {
      weasel.phase = transitionWeaselPhase(weasel.phase, 'DIG_COMPLETE');
      weasel.phaseTimer = 0;
    }
    return;
  }
  if (weasel.phase === 'grabbing') {
    if (weasel.phaseTimer >= weaselsConfig.grabSeconds) {
      // The hen vanishes into the hole once the pull-down finishes.
      eatHen(state, weasel, events);
      weasel.phase = transitionWeaselPhase(weasel.phase, 'GRAB_COMPLETE');
      weasel.phaseTimer = 0;
    }
  }
}

function updateWeasel(
  state: GameState,
  weasel: WeaselState,
  dt: number,
  events: SimulationEvent[],
): boolean {
  if (weasel.phase === 'digging' || weasel.phase === 'grabbing') {
    if (!canEatFromCoop(state, weasel.targetCoop)) {
      finishRaid(weasel);
    } else {
      stepBurrowRaid(state, weasel, dt, events);
      return true;
    }
  }
  if (weasel.phase === 'retreating') {
    stepBurrowRaid(state, weasel, dt, events);
    return weasel.phaseTimer < weaselsConfig.retreatSeconds;
  }
  return false;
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
  const night = isNight(state.timeOfDay, state.cheats.timeOverride);
  if (!night) {
    // Dawn aborts burrow raids still in the digging phase; weasels already
    // grabbing a hen finish the pull and retreat on their own.
    for (const weasel of state.weasels) {
      if (weasel.phase === 'digging') {
        finishRaid(weasel);
      }
    }
  }
  state.weasels = state.weasels.filter((weasel) =>
    updateWeasel(state, weasel, dt, events),
  );
}
