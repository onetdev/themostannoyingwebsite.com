import { resolveWorkerPositionForState } from './collision';
import type { GameState, Vec2 } from './types';

export function setWorkerTarget(state: GameState, target: Vec2): GameState {
  if (!Number.isFinite(target.x) || !Number.isFinite(target.z)) {
    return state;
  }

  return {
    ...state,
    worker: {
      ...state.worker,
      target: resolveWorkerPositionForState(state, target),
    },
  };
}
