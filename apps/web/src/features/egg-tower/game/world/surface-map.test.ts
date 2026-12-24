import {
  buildSurfaceMap,
  cellKey,
  cellToWorldCenter,
  getBasePermissions,
  isVoidCell,
  parseCellKey,
  SURFACE_MAP_BOUNDS,
  surfaceAt,
  worldToCell,
} from './surface-map';

describe('egg tower surface map', () => {
  const map = buildSurfaceMap();

  it('is sparse: void outside the decorated bounds, grass inside the yard', () => {
    expect(isVoidCell(map, SURFACE_MAP_BOUNDS.minTX - 1, 0)).toBe(true);
    expect(isVoidCell(map, SURFACE_MAP_BOUNDS.maxTX, 0)).toBe(true);
    expect(isVoidCell(map, 0, SURFACE_MAP_BOUNDS.minTZ - 1)).toBe(true);
    expect(surfaceAt(map, 0, 0)).toBe('grass');
    expect(isVoidCell(map, 0, 0)).toBe(false);
  });

  it('paints paths, pond, pavement, road, and crosswalk from the shared descriptors', () => {
    // path-north-walk starts at (-7, 9).
    expect(surfaceAt(map, -7, 9)).toBe('dirt');
    // path-north-link is the rocky variant at (-7, 4).
    expect(surfaceAt(map, -7, 4)).toBe('path_with_rocks');
    // Pond is 8x6 at (5, 16).
    expect(surfaceAt(map, 5, 16)).toBe('water');
    expect(surfaceAt(map, 12, 21)).toBe('water');
    // West pavement, the crosswalk, east pavement, and the road.
    expect(surfaceAt(map, -20, 23)).toBe('sidewalk');
    expect(surfaceAt(map, 0, 23)).toBe('sidewalk');
    expect(surfaceAt(map, 10, 23)).toBe('sidewalk');
    expect(surfaceAt(map, 0, 24)).toBe('road');
  });

  it('derives base permissions per surface type', () => {
    const grass = getBasePermissions(map, 0, 0);
    expect(grass).toEqual({
      walk: true,
      drive: false,
      swim: false,
      blocked: false,
    });

    const water = getBasePermissions(map, 5, 16);
    expect(water.swim).toBe(true);
    expect(water.walk).toBe(false);

    const road = getBasePermissions(map, 0, 24);
    expect(road.drive).toBe(true);
    expect(road.walk).toBe(false);

    // Pavement is customers-only: neither walk nor drive for gameplay actors.
    const pavement = getBasePermissions(map, -20, 23);
    expect(pavement.walk).toBe(false);
    expect(pavement.drive).toBe(false);

    // Crosswalk admits the truck.
    const crosswalk = getBasePermissions(map, 0, 23);
    expect(crosswalk.drive).toBe(true);
    expect(crosswalk.walk).toBe(false);

    // Void is blocked for everything.
    const voidCell = getBasePermissions(map, SURFACE_MAP_BOUNDS.minTX - 1, 0);
    expect(voidCell).toEqual({
      walk: false,
      drive: false,
      swim: false,
      blocked: true,
    });

    // Decor grass outside the yard is not walkable.
    const decor = getBasePermissions(map, -18, 0);
    expect(decor.walk).toBe(false);
    expect(decor.blocked).toBe(true);
  });

  it('round-trips cell keys and converts grid <-> world', () => {
    expect(parseCellKey(cellKey(4, -3))).toEqual({ tx: 4, tz: -3 });
    expect(cellToWorldCenter({ tx: 4, tz: -3 })).toEqual({ x: 4.5, z: -2.5 });
    expect(worldToCell(4.9, -2.1)).toEqual({ tx: 4, tz: -3 });
  });
});
