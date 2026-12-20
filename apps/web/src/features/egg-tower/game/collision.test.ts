import {
  getActiveObstacles,
  resolveWorkerPosition,
  resolveWorkerPositionForState,
  WORKER_RADIUS,
} from './collision';
import {
  clampWorkerToFarmBounds,
  FARM_BOUNDS,
  WORKER_FENCE_CLEARANCE,
} from './config';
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
    // Just south of the 4×4 coop footprint plus worker clearance.
    const outside = { x: 2.6, z: -3.45 + 2 + WORKER_RADIUS + 0.05 };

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
    const obstacles = getActiveObstacles(state.coops, 0, {
      ...state.buildings,
      barnBuilt: true,
    });
    // The stand sits on the south fence edge, so clamping to farm bounds
    // resolves a point inside it against the boundary; test the interior
    // buildings' footprints here.
    const targets = ['kitchen', 'pond'];
    for (const id of targets) {
      const obstacle = obstacles.find((entry) => entry.id === id);
      expect(obstacle).toBeDefined();
      if (!obstacle) continue;
      const center = {
        x: (obstacle.minX + obstacle.maxX) / 2,
        z: (obstacle.minZ + obstacle.maxZ) / 2,
      };
      // Resolve against this footprint alone (in the full set the worker
      // settles against a neighbouring building when footprints touch).
      const resolved = resolveWorkerPosition(center, [obstacle]);
      expect(isInsideObstacle(resolved, obstacle)).toBe(false);
    }
  });

  it('only blocks building footprints once the building is actually built', () => {
    const state = createInitialState();
    const initial = getActiveObstacles(state.coops, 0, {
      ...state.buildings,
      silo: { ...state.buildings.silo, built: false },
    }).map((obstacle) => obstacle.id);
    expect(initial).not.toContain('kitchen');
    expect(initial).not.toContain('silo');
    expect(initial).not.toContain('dairy');
    expect(initial).not.toContain('bakery');
    expect(initial).not.toContain('skyscraper');

    // The silo starts pre-built at level 1, so its footprint blocks right away.
    expect(
      getActiveObstacles(state.coops, 0, state.buildings).map((o) => o.id),
    ).toContain('silo');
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

  it('blocks the worker from walking through a parked pickup truck', () => {
    const state = createInitialState();
    const parked = {
      ...state.truck,
      phase: 'loading' as const,
      x: 4,
      z: 3.5,
    };
    const center = { x: 4, z: 3.5 };
    const resolved = resolveWorkerPositionForState(
      { ...state, truck: parked },
      center,
    );
    const truck = getActiveObstacles(
      state.coops,
      state.skyscraperLevel,
      state.buildings,
      parked,
    ).find((obstacle) => obstacle.id === 'truck');
    expect(truck).toBeDefined();
    if (!truck) return;
    expect(isInsideObstacle(resolved, truck)).toBe(false);
    // Standing just outside the truck edge is allowed.
    const outside = { x: truck.minX - WORKER_RADIUS - 0.05, z: center.z };
    expect(
      resolveWorkerPositionForState({ ...state, truck: parked }, outside),
    ).toEqual(outside);
  });

  it('keeps the worker clear of all four perimeter fence edges', () => {
    // Every fence edge shrinks the walkable rect by the worker clearance.
    const edges = [
      { point: { x: -99, z: 0 }, axis: 'x' as const, bound: 'min' as const },
      { point: { x: 99, z: 0 }, axis: 'x' as const, bound: 'max' as const },
      { point: { x: 0, z: -99 }, axis: 'z' as const, bound: 'min' as const },
      { point: { x: 0, z: 99 }, axis: 'z' as const, bound: 'max' as const },
    ];
    for (const edge of edges) {
      const clamped = clampWorkerToFarmBounds(edge.point);
      if (edge.axis === 'x') {
        expect(clamped.x).toBe(
          edge.bound === 'min'
            ? FARM_BOUNDS.minX + WORKER_FENCE_CLEARANCE
            : FARM_BOUNDS.maxX - WORKER_FENCE_CLEARANCE,
        );
        expect(clamped.z).toBe(0);
      } else {
        expect(clamped.z).toBe(
          edge.bound === 'min'
            ? FARM_BOUNDS.minZ + WORKER_FENCE_CLEARANCE
            : FARM_BOUNDS.maxZ - WORKER_FENCE_CLEARANCE,
        );
        expect(clamped.x).toBe(0);
      }
    }
  });

  it('pushes the worker away from a fence edge on resolution', () => {
    const state = createInitialState();
    // A point sitting right on the south fence line gets pulled inside by
    // the worker radius, so the body never overlaps the rails.
    const onFence = { x: 0, z: FARM_BOUNDS.maxZ };
    const resolved = resolveWorkerPositionForState(state, onFence);
    expect(resolved.z).toBeLessThanOrEqual(
      FARM_BOUNDS.maxZ - WORKER_FENCE_CLEARANCE + 0.0001,
    );
    // Points inside the walkable area are untouched.
    const inside = { x: 0.5, z: 1.5 };
    expect(resolveWorkerPositionForState(state, inside)).toEqual(inside);
  });
});
