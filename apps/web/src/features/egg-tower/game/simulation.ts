import { MAX_STEP_SECONDS } from './config';
import { advanceSimulation } from './sim-tick';
import type { GameInput, GameState, SimulationEvent } from './types';

export { createInitialState } from './create-state';
export { setWorkerTarget } from './targeting';

export function stepSimulation(
  state: GameState,
  input: GameInput,
  deltaSeconds: number,
  events?: SimulationEvent[],
): GameState {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
    return state;
  }

  const dt = Math.min(deltaSeconds, MAX_STEP_SECONDS);
  return advanceSimulation(state, input, dt, events);
}
