import * as THREE from 'three';
import {
  buildNavGrid,
  buildSurfaceMap,
  createInitialState,
  type GameState,
} from '#/game';
import {
  groundPointFromRay,
  isCellWalkable,
  nearestWalkableCell,
  resolvePick,
} from './picker';

describe('grid picker', () => {
  const map = buildSurfaceMap();

  it('intersects a downward ray with the ground plane', () => {
    const point = groundPointFromRay(
      new THREE.Vector3(0, 10, 0),
      new THREE.Vector3(1, -1, 0).normalize(),
    );
    expect(point).not.toBeNull();
    expect(point?.x).toBeCloseTo(10, 6);
    expect(point?.z).toBeCloseTo(0, 6);
    expect(
      groundPointFromRay(
        new THREE.Vector3(0, 10, 0),
        new THREE.Vector3(1, 0, 0),
      ),
    ).toBeNull();
  });

  it('walks to the clicked walkable ground cell centre', () => {
    const state = createInitialState();
    // Tile (2, 3) hosts the locked bread-storage pad, so pick open ground.
    const pick = resolvePick(map, state, { x: -4.6, z: 7.3 });
    expect(pick.priority).toBe('ground');
    expect(pick.cell).toEqual({ tx: -5, tz: 7 });
    expect(pick.point).toEqual({ x: -4.5, z: 7.5 });
  });

  it('picks an active purchase pad before the ground', () => {
    const state = createInitialState();
    // Scythe pad is at tile (-3, -1) → world (-2.5, -0.5).
    const pick = resolvePick(map, state, { x: -2.5, z: -0.5 });
    expect(pick.priority).toBe('pad');
    expect(pick.stationId).toBeDefined();
  });

  it('picks a wide building plot anywhere inside its footprint', () => {
    const state = {
      ...createInitialState(),
      buildings: {
        ...createInitialState().buildings,
        barnBuilt: true,
      },
    };
    // Cattle yard spans tiles x -13..-8, z 6..10 (centre -10.5, 8).
    // A corner tile far from the plot centre must still resolve the plot.
    const pick = resolvePick(map, state, { x: -12.5, z: 9.5 });
    expect(pick.priority).toBe('pad');
    expect(pick.stationId).toBe('cattle-area');
  });

  it('finds the nearest walkable cell within 4 cells of a blocked tile', () => {
    const state = createInitialState();
    const blockedState: GameState = {
      ...state,
      purchases: { ...state.purchases, barn: 1 },
    };
    const grid = buildNavGrid(map, blockedState);
    const blocked = { tx: -10, tz: 4 };
    expect(isCellWalkable(grid, blocked.tx, blocked.tz)).toBe(false);
    const nearest = nearestWalkableCell(grid, blocked);
    expect(nearest).not.toBeNull();
  });

  it('bumps a water click to the nearest walkable cell', () => {
    const state = createInitialState();
    const grid = buildNavGrid(map, state);
    const pick = resolvePick(map, state, { x: 5.5, z: 7.5 });
    expect(pick.priority).toBe('blocked');
    expect(
      isCellWalkable(grid, Math.floor(pick.point.x), Math.floor(pick.point.z)),
    ).toBe(true);
  });
});
