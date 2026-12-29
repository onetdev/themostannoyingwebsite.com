import { simulationConfig } from '#/config';
import { BARN_WORLD_BOUNDS } from '#/game/layout/positions';
import { buildNavGrid, NAV_WALK, permissionsAt, planPath } from '#/game/nav';
import type { GameState, Vec2 } from '#/game/types';
import { buildSurfaceMap } from '#/game/world';
import { getActiveObstacles, resolveWorkerPositionForState } from './collision';
import {
  createInitialState,
  setWorkerTarget,
  stepSimulation,
} from './simulation';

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

function pathFor(from: Vec2, to: Vec2, state: GameState) {
  const grid = buildNavGrid(buildSurfaceMap(), state);
  return planPath(grid, from, to, {
    mask: NAV_WALK,
    clearance: simulationConfig.worker.radius,
  });
}

describe('worker click pathfinding', () => {
  it('routes around the exact building boxes', () => {
    const state = createInitialState();
    const obstacles = getActiveObstacles(
      state.coops,
      state.dataCenterLevel,
      state.buildings,
    );
    const from = {
      x: BARN_WORLD_BOUNDS.minX - 0.8,
      z: BARN_CENTER.z,
    };
    const to = {
      x: BARN_WORLD_BOUNDS.maxX + 0.8,
      z: BARN_CENTER.z,
    };
    // Built barn: path must go around the footprint.
    const builtState: GameState = {
      ...state,
      buildings: { ...state.buildings, barnBuilt: true },
    };
    const path = pathFor(from, to, builtState)?.path ?? [];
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

  it('routes around obstacles instead of walking through them', () => {
    const state = createInitialState();
    const obstacles = getActiveObstacles(
      state.coops,
      state.dataCenterLevel,
      state.buildings,
    );
    const from = { x: BARN_WORLD_BOUNDS.minX - 3.2, z: BARN_CENTER.z };
    const to = { x: BARN_WORLD_BOUNDS.maxX + 1.5, z: BARN_CENTER.z };
    const builtState: GameState = {
      ...state,
      buildings: { ...state.buildings, barnBuilt: true },
    };
    const path = pathFor(from, to, builtState)?.path ?? [];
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
      buildings: { ...state.buildings, barnBuilt: true },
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

    let current = targeted;
    let previous = { x: current.worker.x, z: current.worker.z };
    const steps = Math.ceil(14 / 0.05);
    for (let i = 0; i < steps; i += 1) {
      current = stepSimulation(current, IDLE, 0.05);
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

  it('keeps every routed waypoint on walkable nav cells', () => {
    const state = createInitialState();
    const grid = buildNavGrid(buildSurfaceMap(), state);
    const targeted = setWorkerTarget(state, { x: 4, z: -4 });
    for (const waypoint of targeted.worker.path) {
      const cell = { tx: Math.floor(waypoint.x), tz: Math.floor(waypoint.z) };
      expect(permissionsAt(grid, cell.tx, cell.tz) & NAV_WALK).toBe(NAV_WALK);
    }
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
