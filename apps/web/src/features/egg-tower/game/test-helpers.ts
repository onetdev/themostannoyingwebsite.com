import { MAX_STEP_SECONDS } from './config';
import { stepSimulation } from './sim/simulation';
import type { GameInput, GameState } from './types';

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
