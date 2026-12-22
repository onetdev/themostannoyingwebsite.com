import { MAX_STEP_SECONDS, PURCHASE_DWELL_SECONDS } from './config';
import { stepSimulation } from './sim/simulation';
import { getPurchaseStations } from './station-registry';
import type { GameInput, GameState, Vec2 } from './types';

export const IDLE_INPUT: GameInput = { move: { x: 0, z: 0 } };

export function stepMany(
  state: GameState,
  seconds: number,
  input: GameInput = IDLE_INPUT,
): GameState {
  const steps = Math.ceil(seconds / MAX_STEP_SECONDS);
  let current = state;
  for (let i = 0; i < steps; i += 1) {
    current = stepSimulation(current, input, seconds / steps);
  }
  return current;
}

/** Moves the worker to a point without changing any other state. */
export function place(state: GameState, point: Vec2): GameState {
  return {
    ...state,
    worker: {
      ...state.worker,
      x: point.x,
      z: point.z,
      isMoving: false,
      target: null,
    },
  };
}

/** Builds the barn and silo with a small wheat reserve for tests that need them. */
export function withBarn(state: GameState, wheat = 20): GameState {
  return {
    ...state,
    buildings: {
      ...state.buildings,
      barnBuilt: true,
      silo: { ...state.buildings.silo, built: true, wheat },
    },
  };
}

/** Stands on a station's pad with enough cash to buy it and steps until bought. */
export function buyStation(state: GameState, id: string): GameState {
  const station = getPurchaseStations(state).find((entry) => entry.id === id);
  if (!station) {
    throw new Error(`missing station ${id}`);
  }
  const rich: GameState = { ...state, coins: station.cost + 100 };
  return stepMany(
    place(rich, { x: station.x, z: station.z }),
    PURCHASE_DWELL_SECONDS + 4,
  );
}
