import { BARN_WORLD_BOUNDS } from '../config';
import { createInitialState } from '../sim/create-state';
import type { GameState } from '../types';
import { buildSurfaceMap } from '../world';
import {
  buildNavGrid,
  NAV_DRIVE,
  NAV_SWIM,
  NAV_WALK,
  nearestWalkable,
  permissionsAt,
  planPath,
  resolveVehicleConflict,
} from './nav';

function withBarn(state: GameState): GameState {
  return {
    ...state,
    buildings: { ...state.buildings, barnBuilt: true },
  };
}

describe('unified nav grid', () => {
  const map = buildSurfaceMap();
  const state = createInitialState();

  it('derives walk/drive/swim permissions from the surface map', () => {
    const grid = buildNavGrid(map, state);
    // Yard grass is walkable.
    expect(permissionsAt(grid, 0, 0) & NAV_WALK).toBe(NAV_WALK);
    // Road cells are driveable only.
    expect(permissionsAt(grid, 0, 24) & NAV_DRIVE).toBe(NAV_DRIVE);
    expect(permissionsAt(grid, 0, 24) & NAV_WALK).toBe(0);
    // Pond water is swimmable only.
    expect(permissionsAt(grid, 5, 16) & NAV_SWIM).toBe(NAV_SWIM);
    expect(permissionsAt(grid, 5, 16) & NAV_WALK).toBe(0);
    // Void cells carry no permission bits.
    expect(permissionsAt(grid, -100, -100)).toBe(0);
  });

  it('blocks cells covered by live colliders (built barn)', () => {
    const withBuiltBarn = withBarn(state);
    const grid = buildNavGrid(map, withBuiltBarn);
    const barnCell = {
      tx: Math.floor((BARN_WORLD_BOUNDS.minX + BARN_WORLD_BOUNDS.maxX) / 2),
      tz: Math.floor((BARN_WORLD_BOUNDS.minZ + BARN_WORLD_BOUNDS.maxZ) / 2),
    };
    expect(permissionsAt(grid, barnCell.tx, barnCell.tz) & NAV_WALK).toBe(0);
    // Without the barn the same cell is walkable.
    const openGrid = buildNavGrid(map, state);
    expect(permissionsAt(openGrid, barnCell.tx, barnCell.tz) & NAV_WALK).toBe(
      NAV_WALK,
    );
  });

  it('routes around a built barn without cutting corners', () => {
    const grid = buildNavGrid(map, withBarn(state));
    const from = {
      x: BARN_WORLD_BOUNDS.minX - 2,
      z: (BARN_WORLD_BOUNDS.minZ + BARN_WORLD_BOUNDS.maxZ) / 2,
    };
    const to = {
      x: BARN_WORLD_BOUNDS.maxX + 2,
      z: (BARN_WORLD_BOUNDS.minZ + BARN_WORLD_BOUNDS.maxZ) / 2,
    };
    const planned = planPath(grid, from, to);
    expect(planned).not.toBeNull();
    expect(planned?.goalResolution).toBe('exact');
    expect(planned?.path.length).toBeGreaterThan(1);
    // Every waypoint cell is walkable.
    for (const point of planned?.path ?? []) {
      const cell = { tx: Math.floor(point.x), tz: Math.floor(point.z) };
      expect(permissionsAt(grid, cell.tx, cell.tz) & NAV_WALK).toBe(NAV_WALK);
    }
  });

  it('snaps a blocked target to the nearest matching walkable cell', () => {
    const grid = buildNavGrid(map, withBarn(state));
    const insideBarn = {
      x: (BARN_WORLD_BOUNDS.minX + BARN_WORLD_BOUNDS.maxX) / 2,
      z: (BARN_WORLD_BOUNDS.minZ + BARN_WORLD_BOUNDS.maxZ) / 2,
    };
    const planned = planPath(grid, { x: 0, z: 0 }, insideBarn);
    expect(planned?.goalResolution).toBe('nearest');
    expect(planned?.goal.tx).toBeDefined();
  });

  it('finds the nearest walkable cell within a radius', () => {
    const grid = buildNavGrid(map, state);
    // Water cell (5,16) has a walkable neighbour within radius 4.
    const nearest = nearestWalkable(grid, { x: 5.5, z: 16.5 }, 4);
    expect(nearest).not.toBeNull();
    if (nearest) {
      expect(permissionsAt(grid, nearest.tx, nearest.tz) & NAV_WALK).toBe(
        NAV_WALK,
      );
    }
  });

  it('yields the vehicle and pushes a trapped entity to a free cell', () => {
    const grid = buildNavGrid(map, state);
    const vehicleCell = { tx: 2, tz: 2 };
    const nextCell = { tx: 3, tz: 2 };
    const entity = { id: 'worker', tx: 3, tz: 2 };
    const conflict = resolveVehicleConflict(grid, {
      vehicleCell,
      nextCells: [nextCell],
      entities: [entity],
    });
    expect(conflict.vehicleYields).toBe(true);
    // Entity may be moved out of the vehicle path to a free walkable cell.
    for (const move of conflict.moves) {
      expect(permissionsAt(grid, move.to.tx, move.to.tz) & NAV_WALK).toBe(
        NAV_WALK,
      );
    }
  });
});
