import type { GameState, Vec2 } from '../types';
import { getActiveObstacles, resolveWorkerPositionForState } from './collision';
import { planWorkerPath } from './worker-path';

export function setWorkerTarget(state: GameState, target: Vec2): GameState {
  if (!Number.isFinite(target.x) || !Number.isFinite(target.z)) {
    return state;
  }

  const resolved = resolveWorkerPositionForState(state, target);
  const obstacles = getActiveObstacles(
    state.coops,
    state.dataCenterLevel,
    state.buildings,
    state.truck,
    state.lamps,
  );
  const planned = planWorkerPath(
    { x: state.worker.x, z: state.worker.z },
    resolved,
    obstacles,
  );
  return {
    ...state,
    worker: {
      ...state.worker,
      target: resolved,
      // Fall back to direct steering when pathfinding finds no route so a
      // click still behaves like the old straight-line walk.
      path: planned.length > 0 ? planned : [resolved],
    },
  };
}
