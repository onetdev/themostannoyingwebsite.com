import {
  BAKERY_COLLIDER,
  BARN_COLLIDER,
  COOP_HOUSE_LOCAL_BOX,
  clampWorkerToFarmBounds,
  DATA_CENTER_COLLIDER,
  FARM_BOUNDS,
  POND_COLLIDER,
  SILO_COLLIDER,
  STAND_COLLIDER,
  TRASH_COLLIDER,
  WORKER_FENCE_CLEARANCE,
} from '../config';
import type { Vec2 } from '../types';
import {
  getActiveObstacles,
  getTruckObstacle,
  resolveWorkerPosition,
  resolveWorkerPositionForState,
  WORKER_RADIUS,
} from './collision';
import { createInitialState } from './simulation';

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
  it('pushes a point out of the exact coop house box while leaving the yard walkable', () => {
    const coop = { x: 9, z: 12, unlocked: true };
    const obstacles = getActiveObstacles([coop]);
    const [coopObstacle] = obstacles;
    if (!coopObstacle) {
      throw new Error('expected a coop obstacle');
    }
    const inside = coopObstacle;
    expect(inside).toEqual({
      id: `coop-${coop.x}-${coop.z}`,
      minX: coop.x + COOP_HOUSE_LOCAL_BOX.minX,
      maxX: coop.x + COOP_HOUSE_LOCAL_BOX.maxX,
      minZ: coop.z + COOP_HOUSE_LOCAL_BOX.minZ,
      maxZ: coop.z + COOP_HOUSE_LOCAL_BOX.maxZ,
    });

    const houseCenter = {
      x: (inside.minX + inside.maxX) / 2,
      z: (inside.minZ + inside.maxZ) / 2,
    };
    const resolved = resolveWorkerPosition(houseCenter, obstacles);
    expect(resolved).not.toEqual(houseCenter);
    expect(isInsideObstacle(resolved, inside)).toBe(false);

    // Inside the fenced 8×6 yard but outside the 3×3 hen house is walkable.
    const yardCorner = {
      x: coop.x + 2.5,
      z: coop.z + 1.5,
    };
    expect(resolveWorkerPosition(yardCorner, obstacles)).toEqual(yardCorner);
  });

  it('allows standing just outside the worker-clearance edge of the coop house', () => {
    const coop = { x: 9, z: 12, unlocked: true };
    const obstacles = getActiveObstacles([coop]);
    const [coopObstacle] = obstacles;
    if (!coopObstacle) {
      throw new Error('expected a coop obstacle');
    }
    // Just east of the coop house box, inside the yard and clear of fences.
    const outside = {
      x: coopObstacle.maxX + WORKER_RADIUS + 0.05,
      z: (coopObstacle.minZ + coopObstacle.maxZ) / 2,
    };
    expect(resolveWorkerPosition(outside, obstacles)).toEqual(outside);
  });

  it('skips locked coops so their footprints do not block movement', () => {
    const obstacles = getActiveObstacles([
      { x: 9.5, z: 12.5, unlocked: false },
    ]);
    const coopObstacles = obstacles.filter((obstacle) =>
      obstacle.id.startsWith('coop-'),
    );
    const point = { x: 9.5, z: 12.5 };

    expect(coopObstacles).toHaveLength(0);
    expect(resolveWorkerPosition(point, obstacles)).toEqual(point);
  });

  it('blocks the exact building footprints', () => {
    const state = createInitialState();
    const obstacles = getActiveObstacles(state.coops, 0, {
      ...state.buildings,
      barnBuilt: true,
      bakery: true,
      silo: { ...state.buildings.silo, built: true },
      dairy: { ...state.buildings.dairy, built: true },
    });
    const expected: Record<string, typeof BARN_COLLIDER> = {
      kitchen: BARN_COLLIDER,
      silo: SILO_COLLIDER,
      bakery: BAKERY_COLLIDER,
      stand: STAND_COLLIDER,
      trash: TRASH_COLLIDER,
      pond: POND_COLLIDER,
    };
    // The stand sits on the south fence edge, so clamping to farm bounds
    // resolves a point inside it against the boundary; test every footprint
    // against its own exact collider box here.
    for (const [id, box] of Object.entries(expected)) {
      const obstacle = obstacles.find((entry) => entry.id === id);
      expect(obstacle).toEqual({ id, ...box });
      if (!obstacle) continue;
      const center = {
        x: (obstacle.minX + obstacle.maxX) / 2,
        z: (obstacle.minZ + obstacle.maxZ) / 2,
      };
      const resolved = resolveWorkerPosition(center, [obstacle]);
      expect(isInsideObstacle(resolved, obstacle)).toBe(false);
    }
  });

  it('uses exact off-grid collider sizes instead of whole-tile boxes', () => {
    const expectedWidths: [string, typeof BARN_COLLIDER][] = [
      ['kitchen', BARN_COLLIDER],
      ['silo', SILO_COLLIDER],
      ['bakery', BAKERY_COLLIDER],
      ['stand', STAND_COLLIDER],
      ['trash', TRASH_COLLIDER],
      ['pond', POND_COLLIDER],
      ['data-center', DATA_CENTER_COLLIDER],
    ];
    const state = createInitialState();
    const obstacles = getActiveObstacles(state.coops, 1, {
      ...state.buildings,
      barnBuilt: true,
      bakery: true,
      silo: { ...state.buildings.silo, built: true },
      dairy: { ...state.buildings.dairy, built: true },
    });
    for (const [id, box] of expectedWidths) {
      const obstacle = obstacles.find((entry) => entry.id === id);
      expect(obstacle).toEqual({ id, ...box });
      expect(box.maxX - box.minX).toBeGreaterThan(0);
    }
    // Exact sizes come from the authored meshes, not the 1×1 tile grid.
    expect(TRASH_COLLIDER.maxX - TRASH_COLLIDER.minX).toBeCloseTo(0.836, 2);
    expect(BAKERY_COLLIDER.maxX - BAKERY_COLLIDER.minX).toBeCloseTo(1.72, 2);
    expect(DATA_CENTER_COLLIDER.maxX - DATA_CENTER_COLLIDER.minX).toBeCloseTo(
      5.14,
      2,
    );
  });

  it('only blocks building footprints once the building is actually built', () => {
    const state = createInitialState();
    const initial = getActiveObstacles(state.coops, 0, {
      ...state.buildings,
      silo: { ...state.buildings.silo, built: false },
    }).map((obstacle) => obstacle.id);
    expect(initial).not.toContain('kitchen');
    expect(initial).not.toContain('silo');
    expect(initial.some((id) => id.startsWith('cattle-fence-'))).toBe(false);
    expect(initial).not.toContain('bakery');
    expect(initial).not.toContain('data-center');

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
    expect(built.some((id) => id.startsWith('cattle-fence-'))).toBe(true);
    expect(built).toContain('bakery');
    expect(built).not.toContain('data-center');
    expect(
      getActiveObstacles(state.coops, 1, state.buildings).some(
        (obstacle) => obstacle.id === 'data-center',
      ),
    ).toBe(true);
  });

  it('keeps the chicken yard closed except at its gate, even behind the house', () => {
    const coop = { x: 9, z: 12, unlocked: true };
    const fences = getActiveObstacles([coop]).filter((obstacle) =>
      obstacle.id.startsWith('chicken-fence-'),
    );
    // The north run is split around the house, not dropped: it stays solid
    // along the uncovered yard width.
    const northSegments = fences.filter((obstacle) =>
      obstacle.id.startsWith('chicken-fence-0'),
    );
    expect(northSegments.length).toBeGreaterThan(0);
    const northWidth = northSegments.reduce(
      (width, segment) => width + (segment.maxX - segment.minX),
      0,
    );
    expect(northWidth).toBeGreaterThan(4.5);
    // A point on the north fence outside the house blocks the worker.
    const northProbe = {
      x: coop.x + 3.5,
      z: coop.z - 3 + 0.1,
    };
    expect(
      resolveWorkerPosition(northProbe, getActiveObstacles([coop])),
    ).not.toEqual(northProbe);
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

  it('uses the exact 2×3 moving truck box while arriving or leaving', () => {
    const state = createInitialState();
    const arriving = {
      ...state.truck,
      phase: 'arriving' as const,
      x: 6.25,
      z: 4.4,
    };
    const box = getTruckObstacle(arriving);
    expect(box).not.toBeNull();
    if (!box) return;
    expect(box.id).toBe('truck');
    expect(box.minX).toBeCloseTo(5.25, 5);
    expect(box.maxX).toBeCloseTo(7.25, 5);
    expect(box.minZ).toBeCloseTo(2.9, 5);
    expect(box.maxZ).toBeCloseTo(5.9, 5);
    const obstacles = getActiveObstacles(
      state.coops,
      state.dataCenterLevel,
      state.buildings,
      arriving,
    );
    expect(obstacles.find((obstacle) => obstacle.id === 'truck')).toEqual(box);
    expect(getTruckObstacle({ ...state.truck, phase: 'away' })).toBeNull();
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
      state.dataCenterLevel,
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
