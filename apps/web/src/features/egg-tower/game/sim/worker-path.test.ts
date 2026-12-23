import {
  BARN_WORLD_BOUNDS,
  COOP_HOUSE_COLLIDER,
  STAND_WORLD_BOUNDS,
} from '../config';
import type { GameState, Vec2 } from '../types';
import { getActiveObstacles, resolveWorkerPositionForState } from './collision';
import {
  createInitialState,
  setWorkerTarget,
  stepSimulation,
} from './simulation';
import { planWorkerPath } from './worker-path';

const IDLE = { move: { x: 0, z: 0 } };
const BARN_CENTER = {
  x: (BARN_WORLD_BOUNDS.minX + BARN_WORLD_BOUNDS.maxX) / 2,
  z: (BARN_WORLD_BOUNDS.minZ + BARN_WORLD_BOUNDS.maxZ) / 2,
};

function segmentClearsObstacles(
  from: Vec2,
  to: Vec2,
  obstacles: ReturnType<typeof getActiveObstacles>,
): boolean {
  const steps = Math.max(
    1,
    Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.05),
  );
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    const x = from.x + (to.x - from.x) * t;
    const z = from.z + (to.z - from.z) * t;
    for (const obstacle of obstacles) {
      if (
        x > obstacle.minX + 0.05 &&
        x < obstacle.maxX - 0.05 &&
        z > obstacle.minZ + 0.05 &&
        z < obstacle.maxZ - 0.05
      ) {
        return false;
      }
    }
  }
  return true;
}

describe('worker click pathfinding', () => {
  it('routes around the exact building boxes', () => {
    const obstacles = [
      { id: 'barn', ...BARN_WORLD_BOUNDS },
      { id: 'coop', ...COOP_HOUSE_COLLIDER },
      { id: 'stand', ...STAND_WORLD_BOUNDS },
    ];
    // Colliders follow the authored meshes, not the tile grid.
    expect(BARN_WORLD_BOUNDS.maxX - BARN_WORLD_BOUNDS.minX).toBeCloseTo(
      3.97,
      2,
    );
    expect(COOP_HOUSE_COLLIDER.maxX - COOP_HOUSE_COLLIDER.minX).toBeCloseTo(
      3,
      2,
    );
    const from = {
      x: BARN_WORLD_BOUNDS.minX - 0.8,
      z: (BARN_WORLD_BOUNDS.minZ + BARN_WORLD_BOUNDS.maxZ) / 2,
    };
    const to = {
      x: BARN_WORLD_BOUNDS.maxX + 0.8,
      z: (BARN_WORLD_BOUNDS.minZ + BARN_WORLD_BOUNDS.maxZ) / 2,
    };
    const path = planWorkerPath(from, to, obstacles);
    expect(path.length).toBeGreaterThan(1);
    let previous: Vec2 = from;
    for (const waypoint of path) {
      expect(segmentClearsObstacles(previous, waypoint, obstacles)).toBe(true);
      previous = waypoint;
    }
    expect(path.at(-1)?.x).toBeCloseTo(to.x, 1);
    expect(path.at(-1)?.z).toBeCloseTo(to.z, 1);
  });

  it('routes around obstacles instead of walking through them', () => {
    const state = createInitialState();
    const obstacles = getActiveObstacles(
      state.coops,
      state.dataCenterLevel,
      state.buildings,
    );
    // Direct route from west of the barn plot to east of it crosses the barn.
    const from = { x: BARN_WORLD_BOUNDS.minX - 3.2, z: BARN_CENTER.z };
    const to = { x: BARN_WORLD_BOUNDS.maxX + 1.5, z: BARN_CENTER.z };
    const path = planWorkerPath(from, to, obstacles);
    expect(path.length).toBeGreaterThan(1);
    let previous: Vec2 = from;
    for (const waypoint of path) {
      expect(segmentClearsObstacles(previous, waypoint, obstacles)).toBe(true);
      previous = waypoint;
    }
    const last = path.at(-1);
    expect(last?.x).toBeCloseTo(to.x, 1);
    expect(last?.z).toBeCloseTo(to.z, 1);
  });

  it('walks the worker around the barn when clicking the far side', () => {
    const state = createInitialState();
    const start: GameState = {
      ...state,
      worker: {
        ...state.worker,
        x: BARN_WORLD_BOUNDS.minX - 3.2,
        z: BARN_CENTER.z,
        target: null,
        path: [],
      },
    };
    const goal = { x: BARN_WORLD_BOUNDS.maxX + 1.5, z: BARN_CENTER.z };
    const targeted = setWorkerTarget(start, goal);
    expect(targeted.worker.path.length).toBeGreaterThan(1);
    const obstacles = getActiveObstacles(
      state.coops,
      state.dataCenterLevel,
      state.buildings,
    );

    let current = targeted;
    let previous = { x: current.worker.x, z: current.worker.z };
    const steps = Math.ceil(12 / 0.05);
    for (let i = 0; i < steps; i += 1) {
      current = stepSimulation(current, IDLE, 0.05);
      // The worker's position is clamped outside obstacles at every tick;
      // because the route skirts them it should never be stopped inside.
      const resolved = resolveWorkerPositionForState(current, {
        x: current.worker.x,
        z: current.worker.z,
      });
      expect(resolved.x).toBeCloseTo(current.worker.x, 5);
      expect(resolved.z).toBeCloseTo(current.worker.z, 5);
      previous = { x: current.worker.x, z: current.worker.z };
    }
    expect(previous.x).toBeCloseTo(goal.x, 1);
    expect(previous.z).toBeCloseTo(goal.z, 1);
    expect(current.worker.target).toBeNull();
    expect(current.worker.path).toEqual([]);
    expect(obstacles.length).toBeGreaterThan(0);
  });

  it('clears click paths when keyboard movement takes over', () => {
    const state = createInitialState();
    const targeted = setWorkerTarget(state, { x: 4, z: -4 });
    expect(targeted.worker.path.length).toBeGreaterThan(0);
    const moved = stepSimulation(targeted, { move: { x: 1, z: 0 } }, 0.05);
    expect(moved.worker.path).toEqual([]);
    expect(moved.worker.target).toBeNull();
  });

  it('still allows clicking through the open farm to a nearby destination', () => {
    const state = createInitialState();
    const targeted = setWorkerTarget(state, { x: 1.5, z: 1.5 });
    expect(targeted.worker.path.length).toBeGreaterThan(0);
    expect(targeted.worker.path.at(-1)).toEqual({ x: 1.5, z: 1.5 });
  });

  it('does not click-target inside a parked truck', () => {
    const state = createInitialState();
    const parked = {
      ...state.truck,
      phase: 'parked' as const,
      x: 4,
      z: 3.5,
    };
    const targeted = setWorkerTarget(
      { ...state, truck: parked },
      { x: 4, z: 3.5 },
    );
    expect(targeted.worker.target).not.toBeNull();
    if (!targeted.worker.target) return;
    const truck = getActiveObstacles(
      state.coops,
      state.dataCenterLevel,
      state.buildings,
      parked,
    ).find((obstacle) => obstacle.id === 'truck');
    expect(truck).toBeDefined();
    if (!truck) return;
    const inside =
      targeted.worker.target.x > truck.minX &&
      targeted.worker.target.x < truck.maxX &&
      targeted.worker.target.z > truck.minZ &&
      targeted.worker.target.z < truck.maxZ;
    expect(inside).toBe(false);
  });
});
