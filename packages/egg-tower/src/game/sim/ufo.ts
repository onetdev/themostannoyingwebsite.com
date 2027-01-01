import { buildingsConfig, ufoConfig } from '#/config';
import { isNight } from '#/game/clock';
import { getCowSlotPosition } from '#/game/layout/positions';
import { nextRandomBetween } from '#/game/rng';
import type { GameState, SimulationEvent, UfoState } from '#/game/types';
import { transitionUfoPhase } from './state-machine/ufo-phase';

/** `nextUfoTimer` value meaning this night's visit is already used. */
const NIGHT_DONE = -1;

function activeCowCount(state: GameState): number {
  return Math.min(
    buildingsConfig.dairy.maxCows,
    Math.max(0, Math.floor(state.buildings.dairy.cows)),
  );
}

function canVisit(state: GameState): boolean {
  return (
    state.purchases['cattle-area'] >= 1 &&
    activeCowCount(state) > ufoConfig.protectedCows
  );
}

function scheduleThisNight(state: GameState): void {
  state.ufoNightDay = state.day;
  state.nextUfoTimer = nextRandomBetween(
    state,
    ufoConfig.delayMinSeconds,
    ufoConfig.delayMaxSeconds,
  );
}

function spawnUfo(state: GameState): void {
  const targetCow = activeCowCount(state) - 1;
  const point = getCowSlotPosition(targetCow);
  const ufo: UfoState = {
    id: state.nextUfoId,
    phase: 'arriving',
    phaseTimer: 0,
    x: point.x,
    z: point.z,
    targetCow,
    abducted: false,
  };
  state.nextUfoId += 1;
  state.ufo = ufo;
}

function updateSpawns(state: GameState, dt: number): void {
  if (!isNight(state.timeOfDay, state.cheats.timeOverride)) {
    return;
  }
  // One random visit per night: the night is identified by `state.day`
  // (incremented at dawn), so each dusk rolls a fresh pending timer.
  if (state.ufoNightDay !== state.day) {
    scheduleThisNight(state);
  }
  if (state.nextUfoTimer < 0) {
    return;
  }
  state.nextUfoTimer -= dt;
  if (state.nextUfoTimer > 0) {
    return;
  }
  state.nextUfoTimer = NIGHT_DONE;
  if (state.ufo || !canVisit(state)) {
    return;
  }
  spawnUfo(state);
}

function targetCowStillLast(state: GameState, ufo: UfoState): boolean {
  // A cow bought mid-visit would shift the last slot outside the beam, so the
  // abduction is skipped rather than removing the wrong cow.
  return activeCowCount(state) - 1 === ufo.targetCow;
}

function abductCow(state: GameState, ufo: UfoState, events: SimulationEvent[]) {
  if (ufo.abducted || state.cheats.godMode) {
    return;
  }
  if (state.purchases['cattle-area'] < 1 || !targetCowStillLast(state, ufo)) {
    return;
  }
  if (state.buildings.dairy.cows <= ufoConfig.protectedCows) {
    return;
  }
  state.buildings.dairy.cows -= 1;
  state.stats.cowsLost += 1;
  ufo.abducted = true;
  events.push({
    type: 'ufo-abducted',
    x: ufo.x,
    z: ufo.z,
    cowsLeft: state.buildings.dairy.cows,
  });
}

function stepUfo(
  state: GameState,
  ufo: UfoState,
  dt: number,
  events: SimulationEvent[],
): void {
  ufo.phaseTimer += dt;
  if (ufo.phase === 'arriving') {
    if (ufo.phaseTimer >= ufoConfig.arriveSeconds) {
      ufo.phase = transitionUfoPhase(ufo.phase, 'ARRIVED');
      ufo.phaseTimer = 0;
    }
    return;
  }
  if (ufo.phase === 'beaming') {
    if (ufo.phaseTimer >= ufoConfig.beamSeconds) {
      // The cow vanishes into the beam once the lift completes.
      abductCow(state, ufo, events);
      ufo.phase = transitionUfoPhase(ufo.phase, 'BEAM_COMPLETE');
      ufo.phaseTimer = 0;
    }
  }
}

/**
 * Advances the nightly UFO visit: at night a saucer may glide in over the last
 * cow, switch on its blue beam, lift the cow away and fly off. At most one
 * visit happens per night, and only when the cattle area holds more than one
 * cow.
 */
export function updateUfo(
  state: GameState,
  dt: number,
  events: SimulationEvent[],
): void {
  updateSpawns(state, dt);
  const ufo = state.ufo;
  if (!ufo) {
    return;
  }
  const night = isNight(state.timeOfDay, state.cheats.timeOverride);
  if (!night && ufo.phase === 'arriving') {
    // Dawn aborts a saucer still flying in; a beam already lifting a cow
    // finishes the abduction before leaving.
    ufo.phase = transitionUfoPhase(ufo.phase, 'ABORT');
    ufo.phaseTimer = 0;
  }
  stepUfo(state, ufo, dt, events);
  if (ufo.phase === 'leaving' && ufo.phaseTimer >= ufoConfig.leaveSeconds) {
    state.ufo = null;
  }
}
