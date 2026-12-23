import type { TileRect } from './grid';
import { FARM_TILE_BOUNDS, GATE_TILE_RECT, TILE_PLACEMENTS } from './tile-map';

/** Off-grid fence strips are 20 px (0.2 tile) wide in the target map design. */
export const FENCE_STRIP_TILES = 0.2;

const DECOR_SIDE_WIDTH_TILES = 6;
const DECOR_SOUTH_ROWS = 4;
const PAVEMENT_ROWS = 1;
const ROAD_ROWS = 2;

const MAP_MIN_TX =
  FARM_TILE_BOUNDS.minTX - FENCE_STRIP_TILES - DECOR_SIDE_WIDTH_TILES;
const MAP_MAX_TX =
  FARM_TILE_BOUNDS.maxTX + FENCE_STRIP_TILES + DECOR_SIDE_WIDTH_TILES;
const MAP_MAX_TZ =
  FARM_TILE_BOUNDS.maxTZ + PAVEMENT_ROWS + ROAD_ROWS + DECOR_SOUTH_ROWS;

/**
 * Full drawing extents for the map document: farm yard, off-grid perimeter
 * fence, customer pavement/road and the decor grass around them.
 */
export const FARM_MAP_TILE_EXTENTS = {
  minTX: MAP_MIN_TX,
  maxTX: MAP_MAX_TX,
  minTZ: FARM_TILE_BOUNDS.minTZ,
  maxTZ: MAP_MAX_TZ,
} as const;

export interface FarmMapTileExtents {
  minTX: number;
  maxTX: number;
  minTZ: number;
  maxTZ: number;
}

export type NamedTileRect = TileRect & { id: string };

/** Paved customer rows and vehicle road rows south of the farm fence. */
export const CUSTOMER_AREA_TILE_ROWS = {
  pavement: PAVEMENT_ROWS,
  road: ROAD_ROWS,
} as const;

const CUSTOMER_AREA_WIDTH = MAP_MAX_TX - MAP_MIN_TX;

export const CUSTOMER_PAVEMENT_TILE_RECT: TileRect = {
  tx: MAP_MIN_TX,
  tz: FARM_TILE_BOUNDS.maxTZ,
  tw: CUSTOMER_AREA_WIDTH,
  td: PAVEMENT_ROWS,
};

/** West/east pavement halves split by the 2-tile crosswalk gap. */
export const CUSTOMER_PAVEMENT_WEST_TILE_RECT: TileRect = {
  tx: MAP_MIN_TX,
  tz: FARM_TILE_BOUNDS.maxTZ,
  tw: GATE_TILE_RECT.tx - MAP_MIN_TX,
  td: PAVEMENT_ROWS,
};

export const CUSTOMER_PAVEMENT_EAST_TILE_RECT: TileRect = {
  tx: GATE_TILE_RECT.tx + GATE_TILE_RECT.tw,
  tz: FARM_TILE_BOUNDS.maxTZ,
  tw: MAP_MAX_TX - (GATE_TILE_RECT.tx + GATE_TILE_RECT.tw),
  td: PAVEMENT_ROWS,
};

export const CUSTOMER_ROAD_TILE_RECT: TileRect = {
  tx: MAP_MIN_TX,
  tz: FARM_TILE_BOUNDS.maxTZ + PAVEMENT_ROWS,
  tw: CUSTOMER_AREA_WIDTH,
  td: ROAD_ROWS,
};

/** Truck gate strip occupying the top 0.2 tile of the crosswalk cell. */
export const TRUCK_GATE_TILE_RECT: TileRect = {
  tx: GATE_TILE_RECT.tx,
  tz: GATE_TILE_RECT.tz,
  tw: GATE_TILE_RECT.tw,
  td: FENCE_STRIP_TILES,
};

/** Non-walkable decor grass around the fenced yard and customer road. */
export const FARM_DECOR_TILE_RECTS = {
  west: {
    id: 'grass-west',
    tx: MAP_MIN_TX,
    tz: FARM_TILE_BOUNDS.minTZ,
    tw: FARM_TILE_BOUNDS.minTX - FENCE_STRIP_TILES - MAP_MIN_TX,
    td: FARM_TILE_BOUNDS.maxTZ - FARM_TILE_BOUNDS.minTZ,
  },
  east: {
    id: 'grass-east',
    tx: FARM_TILE_BOUNDS.maxTX + FENCE_STRIP_TILES,
    tz: FARM_TILE_BOUNDS.minTZ,
    tw: MAP_MAX_TX - (FARM_TILE_BOUNDS.maxTX + FENCE_STRIP_TILES),
    td: FARM_TILE_BOUNDS.maxTZ - FARM_TILE_BOUNDS.minTZ,
  },
  south: {
    id: 'grass-south',
    tx: MAP_MIN_TX,
    tz: CUSTOMER_ROAD_TILE_RECT.tz + CUSTOMER_ROAD_TILE_RECT.td,
    tw: CUSTOMER_AREA_WIDTH,
    td: MAP_MAX_TZ - (CUSTOMER_ROAD_TILE_RECT.tz + CUSTOMER_ROAD_TILE_RECT.td),
  },
} as const satisfies Record<string, NamedTileRect>;

function buildSouthFenceRuns(): NamedTileRect[] {
  const start = FARM_TILE_BOUNDS.minTX - FENCE_STRIP_TILES;
  const end = FARM_TILE_BOUNDS.maxTX + FENCE_STRIP_TILES;
  const gaps = [
    {
      start: TILE_PLACEMENTS.stand.tx,
      end: TILE_PLACEMENTS.stand.tx + TILE_PLACEMENTS.stand.tw,
    },
    {
      start: GATE_TILE_RECT.tx,
      end: GATE_TILE_RECT.tx + GATE_TILE_RECT.tw,
    },
  ].sort((a, b) => a.start - b.start);
  const ids = ['fence-south-w', 'fence-south-mid', 'fence-south-e'];
  const runs: NamedTileRect[] = [];
  let cursor = start;
  for (const gap of gaps) {
    if (gap.start > cursor) {
      runs.push({
        id: ids[runs.length] ?? `fence-south-${runs.length}`,
        tx: cursor,
        tz: FARM_TILE_BOUNDS.maxTZ,
        tw: gap.start - cursor,
        td: FENCE_STRIP_TILES,
      });
    }
    cursor = Math.max(cursor, gap.end);
  }
  if (cursor < end) {
    runs.push({
      id: ids[runs.length] ?? `fence-south-${runs.length}`,
      tx: cursor,
      tz: FARM_TILE_BOUNDS.maxTZ,
      tw: end - cursor,
      td: FENCE_STRIP_TILES,
    });
  }
  return runs;
}

/** Off-grid perimeter fence: west/east sides and south runs with gate/stand gaps. */
export const PERIMETER_FENCE_RUNS: readonly NamedTileRect[] = [
  {
    id: 'fence-west',
    tx: FARM_TILE_BOUNDS.minTX - FENCE_STRIP_TILES,
    tz: FARM_TILE_BOUNDS.minTZ,
    tw: FENCE_STRIP_TILES,
    td: FARM_TILE_BOUNDS.maxTZ - FARM_TILE_BOUNDS.minTZ,
  },
  {
    id: 'fence-east',
    tx: FARM_TILE_BOUNDS.maxTX,
    tz: FARM_TILE_BOUNDS.minTZ,
    tw: FENCE_STRIP_TILES,
    td: FARM_TILE_BOUNDS.maxTZ - FARM_TILE_BOUNDS.minTZ,
  },
  ...buildSouthFenceRuns(),
];
