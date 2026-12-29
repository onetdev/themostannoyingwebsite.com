import { simulationConfig } from '#/config';
import { buildNavGrid, NAV_WALK, planPath } from '#/game/nav';
import type { GameState, Vec2 } from '#/game/types';
import { buildSurfaceMap } from '#/game/world';
import { resolveWorkerPositionForState } from './collision';

export function setWorkerTarget(state: GameState, target: Vec2): GameState {
  if (!Number.isFinite(target.x) || !Number.isFinite(target.z)) {
    return state;
  }

  const resolved = resolveWorkerPositionForState(state, target);
  const grid = buildNavGrid(buildSurfaceMap(state.islandSeed), state);
  const planned = planPath(
    grid,
    { x: state.worker.x, z: state.worker.z },
    resolved,
    {
      mask: NAV_WALK,
      clearance: simulationConfig.worker.radius,
    },
  );
  return {
    ...state,
    worker: {
      ...state.worker,
      target: resolved,
      // Fall back to direct steering when pathfinding finds no route so a
      // click still behaves like the old straight-line walk.
      path: planned && planned.path.length > 0 ? planned.path : [resolved],
    },
  };
}
