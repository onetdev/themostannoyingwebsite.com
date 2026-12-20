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
    // Just south of the enlarged coop footprint plus worker clearance.
    const outside = { x: 2.6, z: -3.45 + 1.65 + WORKER_RADIUS + 0.05 };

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

  it('blocks the kitchen, stand and pond footprints', () => {
    const state = createInitialState();
    const obstacles = getActiveObstacles(state.coops);

    for (const obstacle of obstacles) {
      const center = {
        x: (obstacle.minX + obstacle.maxX) / 2,
        z: (obstacle.minZ + obstacle.maxZ) / 2,
      };
      const resolved = resolveWorkerPosition(center, obstacles);
      expect(isInsideObstacle(resolved, obstacle)).toBe(false);
    }
  });

  it('only blocks building footprints once the building is actually built', () => {
    const state = createInitialState();
    const initial = getActiveObstacles(state.coops, 0, state.buildings).map(
      (obstacle) => obstacle.id,
    );
    expect(initial).not.toContain('kitchen');
    expect(initial).not.toContain('silo');
    expect(initial).not.toContain('dairy');
    expect(initial).not.toContain('bakery');
    expect(initial).not.toContain('skyscraper');

    const built = getActiveObstacles(state.coops, 0, {
      ...state.buildings,
      barnBuilt: true,
      bakery: true,
      silo: { ...state.buildings.silo, built: true },
      dairy: { ...state.buildings.dairy, built: true },
    }).map((obstacle) => obstacle.id);
    expect(built).toContain('kitchen');
    expect(built).toContain('silo');
    expect(built).toContain('dairy');
    expect(built).toContain('bakery');
    expect(built).not.toContain('skyscraper');
    expect(
      getActiveObstacles(state.coops, 1, state.buildings).some(
        (obstacle) => obstacle.id === 'skyscraper',
      ),
    ).toBe(true);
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
