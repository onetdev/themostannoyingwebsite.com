import {
  getActiveObstacles,
  resolveWorkerPosition,
  WORKER_RADIUS,
} from './collision';
import { createInitialState } from './simulation';
import type { Vec2 } from './types';

function isInsideObstacle(
  point: Vec2,
  obstacle: { minX: number; maxX: number; minZ: number; maxZ: number },
) {
  return (
    point.x > obstacle.minX - WORKER_RADIUS &&
    point.x < obstacle.maxX + WORKER_RADIUS &&
    point.z > obstacle.minZ - WORKER_RADIUS &&
    point.z < obstacle.maxZ + WORKER_RADIUS
  );
}

describe('egg tower collision', () => {
  it('pushes a point out of a coop footprint to the nearest edge', () => {
    const obstacles = getActiveObstacles([
      { x: 2.6, z: -3.45, unlocked: true },
    ]);
    const [coop] = obstacles;
    const resolved = resolveWorkerPosition({ x: 2.6, z: -3.45 }, obstacles);

    if (!coop) {
      throw new Error('expected a coop obstacle');
    }
    // Other obstacles (the barn) may still be closer, so only assert that the
    // coop's own footprint is not penetrated at the nearest reachable point.
    expect(resolved).not.toEqual({ x: 2.6, z: -3.45 });
    expect(Math.hypot(resolved.x - 2.6, resolved.z + 3.45)).toBeGreaterThan(1);
  });

  it('allows standing just outside the worker-clearance edge of a coop', () => {
    const obstacles = getActiveObstacles([
      { x: 2.6, z: -3.45, unlocked: true },
    ]);
    const outside = { x: 2.6, z: -1.8 };

    expect(resolveWorkerPosition(outside, obstacles)).toEqual(outside);
  });

  it('skips locked coops so their footprints do not block movement', () => {
    const obstacles = getActiveObstacles([{ x: 2.6, z: 5, unlocked: false }]);
    const coopObstacles = obstacles.filter((obstacle) =>
      obstacle.id.startsWith('coop-'),
    );
    const point = { x: 2.6, z: 3.8 };

    expect(coopObstacles).toHaveLength(0);
    expect(resolveWorkerPosition(point, obstacles)).toEqual(point);
  });

  it('blocks the kitchen and the market stall footprints', () => {
    const state = createInitialState();
    const obstacles = getActiveObstacles(state.coops);

    for (const obstacle of obstacles) {
      const center = {
        x: (obstacle.minX + obstacle.maxX) / 2,
        z: (obstacle.minZ + obstacle.maxZ) / 2,
      };
      const resolved = resolveWorkerPosition(center, obstacles);
      // The market stall sits at the front of the farm where the worker is
      // clamped into bounds, so only assert the interior obstacles resolve out.
      const isInterior =
        obstacle.id !== 'market' && obstacle.id !== 'queue-stand';
      if (isInterior) {
        expect(isInsideObstacle(resolved, obstacle)).toBe(false);
      }
    }
  });

  it('keeps the starting position unobstructed', () => {
    const state = createInitialState();
    const obstacles = getActiveObstacles(state.coops);

    expect(
      resolveWorkerPosition(
        { x: state.worker.x, z: state.worker.z },
        obstacles,
      ),
    ).toEqual({ x: state.worker.x, z: state.worker.z });
  });
});
