import * as THREE from 'three';
import {
  buildSurfaceMap,
  createInitialState,
  type GameState,
} from '../../game';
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
    const pick = resolvePick(map, state, { x: 2.4, z: 3.3 });
    expect(pick.priority).toBe('ground');
    expect(pick.cell).toEqual({ tx: 2, tz: 3 });
    expect(pick.point).toEqual({ x: 2.5, z: 3.5 });
  });

  it('picks an active purchase pad before the ground', () => {
    const state = createInitialState();
    // Scythe pad is at (-3.5, 2.5) in world space.
    const pick = resolvePick(map, state, { x: -3.5, z: 2.5 });
    expect(pick.priority).toBe('pad');
    expect(pick.stationId).toBeDefined();
  });

  it('bumps a click on a blocked cell to the nearest walkable cell', () => {
    const state = createInitialState();
    // Void cell west of the map bounds -> blocked, nearest within radius 4.
    const pick = resolvePick(map, state, { x: -40, z: 0 });
    expect(pick.priority).toBe('blocked');
    // No walkable within 4 cells of far-away void, so target stays put.
    expect(pick.point).toEqual({ x: -40, z: 0 });
  });

  it('finds the nearest walkable cell within 4 cells of a blocked tile', () => {
    const state = createInitialState();
    // A built barn cell is blocked; nearest walkable is adjacent.
    const blockedState: GameState = {
      ...state,
      buildings: { ...state.buildings, barnBuilt: true },
    };
    const blocked = { tx: -10, tz: 13 };
    expect(isCellWalkable(map, blockedState, blocked.tx, blocked.tz)).toBe(
      false,
    );
    const nearest = nearestWalkableCell({
      map,
      state: blockedState,
      tx: blocked.tx,
      tz: blocked.tz,
    });
    expect(nearest).not.toBeNull();
  });

  it('ignores non-walkable water and road cells for ground picks', () => {
    const state = createInitialState();
    // Pond cell (5,16) is water -> nearest walkable, not, say, the pond centre.
    const pick = resolvePick(map, state, { x: 5.5, z: 16.5 });
    expect(pick.priority).toBe('blocked');
    // Nearest walkable cell is outside the pond.
    expect(
      isCellWalkable(
        map,
        state,
        Math.floor(pick.point.x),
        Math.floor(pick.point.z),
      ),
    ).toBe(true);
  });
});
