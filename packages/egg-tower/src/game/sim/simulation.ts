import { MAX_STEP_SECONDS } from '#/game/config';
import type { GameInput, GameState, SimulationEvent } from '#/game/types';
import { advanceSimulation } from './sim-tick';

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
