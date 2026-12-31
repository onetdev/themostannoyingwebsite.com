import { worldConfig } from '#/config';
import {
  buildSurfaceMap,
  cellKey,
  type SurfaceMap,
} from '#/game/world/surface-map';
import {
  FARM_ROW_COUNT,
  generateIslandLayout,
  getApronCells,
  getCustomerAreaRects,
  getCustomerTravelSpan,
} from './island-layout';
import {
  MAX_APRON_DEPTH,
  MIN_APRON_DEPTH,
  ROAD_END_EXTRA_TILES,
} from './spatial';
import { FARM_TILE_BOUNDS } from './tile-map';

const NEIGHBORS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function isLand(map: SurfaceMap, tx: number, tz: number): boolean {
  return map.cells.has(cellKey(tx, tz));
}

/** BFS across 4-neighbours from the farm yard; returns reached cell keys. */
function reachableFromFarm(map: SurfaceMap): Set<string> {
  const start = { tx: FARM_TILE_BOUNDS.minTX, tz: FARM_TILE_BOUNDS.minTZ };
  const seen = new Set<string>([cellKey(start.tx, start.tz)]);
  const queue: { tx: number; tz: number }[] = [start];
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) continue;
    for (const [dx, dz] of NEIGHBORS) {
      const nx = current.tx + dx;
      const nz = current.tz + dz;
      const key = cellKey(nx, nz);
      if (seen.has(key) || !map.cells.has(key)) continue;
      seen.add(key);
      queue.push({ tx: nx, tz: nz });
    }
  }
  return seen;
}

describe('seed-driven island layout', () => {
  it('is deterministic: the same seed yields the same layout', () => {
    const a = generateIslandLayout(12345);
    const b = generateIslandLayout(12345);
    expect(a).toEqual(b);
    const separateCall = generateIslandLayout();
    expect(separateCall).toEqual(generateIslandLayout());
    expect(separateCall.seed).toBe(worldConfig.defaultIslandSeed);
  });

  it('generates different outlines for different seeds (sanity sample)', () => {
    const seeds = [1, 2, 3, 4, 5, 99, 424242, 0xdeadbeef];
    const shapes = new Set(
      seeds.map((seed) => {
        const layout = generateIslandLayout(seed);
        return `${layout.westDepths.join('')}|${layout.eastDepths.join('')}`;
      }),
    );
    expect(shapes.size).toBeGreaterThan(1);
  });

  it('keeps every per-row depth within 0..MAX_APRON_DEPTH and road depth in range', () => {
    for (const seed of [worldConfig.defaultIslandSeed, 7, 101, 0x12345678]) {
      const layout = generateIslandLayout(seed);
      expect(layout.westDepths).toHaveLength(FARM_ROW_COUNT);
      expect(layout.eastDepths).toHaveLength(FARM_ROW_COUNT);
      const depths: number[] = [
        ...layout.westDepths,
        ...layout.eastDepths,
        layout.roadWestDepth,
        layout.roadEastDepth,
      ];
      for (const depth of depths) {
        expect(Number.isInteger(depth)).toBe(true);
        expect(depth).toBeGreaterThanOrEqual(MIN_APRON_DEPTH);
        expect(depth).toBeLessThanOrEqual(MAX_APRON_DEPTH);
      }
    }
  });

  it('keeps every row within 1..MAX_APRON_DEPTH and reaches both ends across a sample of seeds', () => {
    const depthsSeen = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const layout = generateIslandLayout(seed);
      const depths: number[] = [...layout.westDepths, ...layout.eastDepths];
      for (const depth of depths) {
        depthsSeen.add(depth);
      }
    }
    expect(Math.min(...depthsSeen)).toBe(MIN_APRON_DEPTH);
    expect(depthsSeen.has(0)).toBe(false);
    expect(depthsSeen.has(MAX_APRON_DEPTH)).toBe(true);
  });

  it('places every plant on an apron cell of its own side, never inside the farm or road', () => {
    for (const seed of [worldConfig.defaultIslandSeed, 11, 222, 3333]) {
      const layout = generateIslandLayout(seed);
      const apronKeys = new Set(
        getApronCells(layout).map((cell) => `${cell.tx},${cell.tz}`),
      );
      for (const plant of layout.plants) {
        expect(apronKeys.has(`${plant.tx},${plant.tz}`)).toBe(true);
        if (plant.side === 'west') {
          expect(plant.tx).toBeLessThan(FARM_TILE_BOUNDS.minTX);
        } else {
          expect(plant.tx).toBeGreaterThanOrEqual(FARM_TILE_BOUNDS.maxTX);
        }
      }
      const keys = layout.plants.map((plant) => `${plant.tx},${plant.tz}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it('guarantees at least one tree on the east side for every sampled seed', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const layout = generateIslandLayout(seed);
      const eastTrees = layout.plants.filter(
        (plant) => plant.side === 'east' && plant.kind === 'tree',
      );
      expect(eastTrees.length).toBeGreaterThanOrEqual(1);
      // The guaranteed east tree is never placed without an east apron cell.
      expect(layout.eastDepths.some((depth) => depth > 0)).toBe(true);
    }
  });

  it('plants roughly half of the apron cells, mostly shrubs with occasional trees', () => {
    const layout = generateIslandLayout(worldConfig.defaultIslandSeed);
    const apron = getApronCells(layout).length;
    expect(layout.plants.length).toBeGreaterThan(0);
    expect(layout.plants.length / apron).toBeGreaterThan(0.3);
    expect(layout.plants.length / apron).toBeLessThan(0.7);
    const trees = layout.plants.filter((plant) => plant.kind === 'tree').length;
    expect(trees / layout.plants.length).toBeLessThan(
      worldConfig.apronTreeChance + 0.1,
    );
    expect(trees).toBeGreaterThanOrEqual(1);
  });

  it('spans the customer pavement and road across farm width, road-row apron and 1 extra tile each end', () => {
    const layout = generateIslandLayout(99);
    const rects = getCustomerAreaRects(layout);
    const minX =
      FARM_TILE_BOUNDS.minTX - layout.roadWestDepth - ROAD_END_EXTRA_TILES;
    const maxX =
      FARM_TILE_BOUNDS.maxTX + layout.roadEastDepth + ROAD_END_EXTRA_TILES;
    expect(ROAD_END_EXTRA_TILES).toBe(1);
    expect(rects.road.tx).toBe(minX);
    expect(rects.road.tx + rects.road.tw).toBe(maxX);
    expect(rects.road.tw).toBe(
      FARM_TILE_BOUNDS.maxTX -
        FARM_TILE_BOUNDS.minTX +
        layout.roadWestDepth +
        layout.roadEastDepth +
        ROAD_END_EXTRA_TILES * 2,
    );
    expect(rects.pavementWest.tx).toBe(minX);
    expect(rects.pavementEast.tx + rects.pavementEast.tw).toBe(maxX);
    expect(rects.pavementWest.tw + rects.pavementEast.tw + 2).toBe(
      rects.road.tw,
    );
  });

  it('places customer spawn and exit on the pavement inside the island edges', () => {
    for (const seed of [0, 99, worldConfig.defaultIslandSeed]) {
      const layout = generateIslandLayout(seed);
      const rects = getCustomerAreaRects(layout);
      const span = getCustomerTravelSpan(layout);
      const minX = rects.road.tx;
      const maxX = rects.road.tx + rects.road.tw;
      expect(span.spawnX).toBeGreaterThan(minX);
      expect(span.exitX).toBeLessThan(maxX);
      expect(span.spawnX).toBeLessThan(span.exitX);
      expect(span.z).toBeGreaterThan(rects.pavementWest.tz);
      expect(span.z).toBeLessThan(
        rects.pavementWest.tz + rects.pavementWest.td,
      );
    }
  });
});

function expectedApronPresence(
  layout: ReturnType<typeof generateIslandLayout>,
  tx: number,
  tz: number,
): 'must' | 'must-not' | null {
  const row = tz - FARM_TILE_BOUNDS.minTZ;
  const west = layout.westDepths[row] ?? 0;
  const east = layout.eastDepths[row] ?? 0;
  const westStep = FARM_TILE_BOUNDS.minTX - 1 - tx;
  const eastStep = tx - FARM_TILE_BOUNDS.maxTX;
  if (westStep >= 0 && westStep <= MAX_APRON_DEPTH) {
    return westStep < west ? 'must' : 'must-not';
  }
  if (eastStep >= 0 && eastStep <= MAX_APRON_DEPTH) {
    return eastStep < east ? 'must' : 'must-not';
  }
  return null;
}

function expectApronSide(
  layout: ReturnType<typeof generateIslandLayout>,
  map: SurfaceMap,
  tz: number,
  side: -1 | 1,
): void {
  for (let step = 0; step <= MAX_APRON_DEPTH; step += 1) {
    const tx =
      side < 0
        ? FARM_TILE_BOUNDS.minTX - 1 - step
        : FARM_TILE_BOUNDS.maxTX + step;
    const presence = expectedApronPresence(layout, tx, tz);
    if (presence === 'must') expect(isLand(map, tx, tz)).toBe(true);
    if (presence === 'must-not') expect(isLand(map, tx, tz)).toBe(false);
  }
}

function expectApronRowDepth(
  layout: ReturnType<typeof generateIslandLayout>,
  map: SurfaceMap,
  tz: number,
): void {
  expectApronSide(layout, map, tz, -1);
  expectApronSide(layout, map, tz, 1);
}

describe('surface map connectivity (the island stays one 4-connected piece)', () => {
  const seeds = [
    worldConfig.defaultIslandSeed,
    1,
    2,
    3,
    17,
    256,
    9999,
    0xabcdef,
  ];

  it('4-connects every occupied cell to the farm yard', () => {
    for (const seed of seeds) {
      const map = buildSurfaceMap(seed);
      const reached = reachableFromFarm(map);
      const missing = [...map.cells.keys()].filter((key) => !reached.has(key));
      expect({ seed, missing }).toEqual({ seed, missing: [] });
    }
  });

  it('has no cell that touches the island only diagonally', () => {
    for (const seed of seeds) {
      const map = buildSurfaceMap(seed);
      for (const key of map.cells.keys()) {
        const [txRaw, tzRaw] = key.split(',');
        const tx = Number(txRaw);
        const tz = Number(tzRaw);
        const touching = NEIGHBORS.some(([dx, dz]) =>
          isLand(map, tx + dx, tz + dz),
        );
        expect({ seed, key, touching }).toEqual({ seed, key, touching: true });
      }
    }
  });

  it('never emits an apron cell past the max depth on any farm row', () => {
    for (const seed of seeds) {
      const layout = generateIslandLayout(seed);
      const map = buildSurfaceMap(seed);
      for (let row = 0; row < FARM_ROW_COUNT; row += 1) {
        expectApronRowDepth(layout, map, FARM_TILE_BOUNDS.minTZ + row);
      }
    }
  });

  it('ends the island flush at the road outer edge (no cells beyond the road, no south grass strip)', () => {
    const layout = generateIslandLayout(worldConfig.defaultIslandSeed);
    const map = buildSurfaceMap(worldConfig.defaultIslandSeed);
    const rects = getCustomerAreaRects(layout);
    const roadBottom = rects.road.tz + rects.road.td;
    for (const key of map.cells.keys()) {
      const tz = Number(key.split(',')[1]);
      expect(tz).toBeLessThan(roadBottom);
    }
    // The road itself spans to the last island row on every column it covers.
    for (let tx = rects.road.tx; tx < rects.road.tx + rects.road.tw; tx += 1) {
      expect(isLand(map, tx, roadBottom - 1)).toBe(true);
    }
    expect(isLand(map, rects.road.tx, roadBottom)).toBe(false);
  });

  it('has no apron on the road rows beyond the straight road-side extensions', () => {
    for (const seed of seeds) {
      const layout = generateIslandLayout(seed);
      const map = buildSurfaceMap(seed);
      const rects = getCustomerAreaRects(layout);
      const roadRows = [rects.road.tz, rects.road.tz + rects.road.td - 1];
      for (const tz of roadRows) {
        expect(isLand(map, rects.road.tx - 1, tz)).toBe(false);
        expect(isLand(map, rects.road.tx + rects.road.tw, tz)).toBe(false);
      }
    }
  });
});
