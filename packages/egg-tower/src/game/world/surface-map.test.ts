import { worldConfig } from '#/config';
import {
  generateIslandLayout,
  getApronCells,
  getCustomerAreaRects,
} from '#/game/layout/island-layout';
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
    expect(surfaceAt(map, 0, -4)).toBe('grass');
    expect(isVoidCell(map, 0, -4)).toBe(false);
  });

  it('paints paths, pond, pavement, road, and crosswalk from the shared descriptors', () => {
    // path-north-walk starts at (-7, 0).
    expect(surfaceAt(map, -7, 0)).toBe('dirt');
    // path-north-link is the rocky variant at (-7, -5).
    expect(surfaceAt(map, -7, -5)).toBe('path_with_rocks');
    // Pond is 8x6 at (5, 7).
    expect(surfaceAt(map, 5, 7)).toBe('water');
    expect(surfaceAt(map, 12, 12)).toBe('water');
    // West pavement, the crosswalk, east pavement, and the road.
    expect(surfaceAt(map, -10, 14)).toBe('sidewalk');
    expect(surfaceAt(map, 0, 14)).toBe('sidewalk');
    expect(surfaceAt(map, 10, 14)).toBe('sidewalk');
    expect(surfaceAt(map, 0, 15)).toBe('road');
  });

  it('derives base permissions per surface type', () => {
    const grass = getBasePermissions(map, 0, 0);
    expect(grass).toEqual({
      walk: true,
      drive: false,
      swim: false,
      blocked: false,
    });

    const water = getBasePermissions(map, 5, 7);
    expect(water.swim).toBe(true);
    expect(water.walk).toBe(false);

    const road = getBasePermissions(map, 0, 15);
    expect(road.drive).toBe(true);
    expect(road.walk).toBe(false);

    // Pavement is customers-only: neither walk nor drive for gameplay actors.
    const pavement = getBasePermissions(map, -10, 14);
    expect(pavement.walk).toBe(false);
    expect(pavement.drive).toBe(false);

    // Crosswalk admits the truck.
    const crosswalk = getBasePermissions(map, 0, 14);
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

    // Apron grass outside the yard is not walkable.
    const layout = generateIslandLayout(worldConfig.defaultIslandSeed);
    const apron = getApronCells(layout)[0];
    if (!apron) throw new Error('expected an apron cell');
    expect(isApronCellAt(layout, apron.tx, apron.tz)).toBe(true);
    const decor = getBasePermissions(map, apron.tx, apron.tz);
    expect(decor.walk).toBe(false);
    expect(decor.blocked).toBe(true);
  });

  it('round-trips cell keys and converts grid <-> world', () => {
    expect(parseCellKey(cellKey(4, -3))).toEqual({ tx: 4, tz: -3 });
    expect(cellToWorldCenter({ tx: 4, tz: -3 })).toEqual({ x: 4.5, z: -2.5 });
    expect(worldToCell(4.9, -2.1)).toEqual({ tx: 4, tz: -3 });
  });
});

describe('seed-driven surface map', () => {
  it('is deterministic for a seed and remembers the seed', () => {
    const a = buildSurfaceMap(4242);
    const b = buildSurfaceMap(4242);
    expect(a.seed).toBe(4242);
    expect([...a.cells.entries()]).toEqual([...b.cells.entries()]);
  });

  it('paints the apron from the seed layout and leaves no cells behind the road', () => {
    const seed = 777;
    const layout = generateIslandLayout(seed);
    const map = buildSurfaceMap(seed);
    const apronKeys = new Set(
      getApronCells(layout).map((cell) => `${cell.tx},${cell.tz}`),
    );
    const rects = getCustomerAreaRects(layout);
    const roadBottom = rects.road.tz + rects.road.td;
    for (const key of map.cells.keys()) {
      const tz = Number(key.split(',')[1]);
      expect(tz).toBeLessThan(roadBottom);
      const [tx, tzNum] = key.split(',').map(Number);
      const inCustomer =
        tx >= rects.road.tx &&
        tx < rects.road.tx + rects.road.tw &&
        tzNum >= rects.road.tz;
      if (apronKeys.has(key)) {
        expect(surfaceAt(map, tx, tzNum)).toBe('grass');
      }
      if (!inCustomer && tzNum >= rects.road.tz) {
        throw new Error(`unexpected cell ${key} on the road rows`);
      }
    }
    for (const key of apronKeys) {
      expect(map.cells.has(key)).toBe(true);
    }
  });

  it('spans the pavement and road across farm width plus the road-row apron', () => {
    for (const seed of [1, 5, 99, worldConfig.defaultIslandSeed]) {
      const layout = generateIslandLayout(seed);
      const map = buildSurfaceMap(seed);
      const rects = getCustomerAreaRects(layout);
      expect(surfaceAt(map, rects.road.tx, rects.road.tz)).toBe('road');
      expect(
        surfaceAt(map, rects.road.tx + rects.road.tw - 1, rects.road.tz),
      ).toBe('road');
      expect(surfaceAt(map, rects.road.tx - 1, rects.road.tz)).toBeNull();
      expect(
        surfaceAt(map, rects.road.tx + rects.road.tw, rects.road.tz),
      ).toBeNull();
    }
  });
});

function isApronCellAt(
  layout: ReturnType<typeof generateIslandLayout>,
  tx: number,
  tz: number,
): boolean {
  return getApronCells(layout).some((cell) => cell.tx === tx && cell.tz === tz);
}
