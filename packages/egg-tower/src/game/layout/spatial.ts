import type { TileRect } from './grid';
import { FARM_TILE_BOUNDS, GATE_TILE_RECT, TILE_PLACEMENTS } from './tile-map';

/** Off-grid fence strips are 20 px (0.2 tile) wide in the target map design. */
export const FENCE_STRIP_TILES = 0.2;

/** Maximum random jagged-apron depth beyond the farm fence on either side. */
export const MAX_APRON_DEPTH = 3;
/** Minimum random jagged-apron depth: every farm row has apron on both sides. */
export const MIN_APRON_DEPTH = 1;
/** Fixed extra tiles the pavement and road stretch past the road-row apron. */
export const ROAD_END_EXTRA_TILES = 1;
export const PAVEMENT_ROWS = 1;
/** Vehicle road rows: two cells per direction (2+2). */
export const ROAD_ROWS = 4;
export const CUSTOMER_AREA_ROWS = PAVEMENT_ROWS + ROAD_ROWS;

/** South edge of the customer pavement / north edge of the vehicle road. */
export const ROAD_START_Z = FARM_TILE_BOUNDS.maxTZ + PAVEMENT_ROWS;
/** World Z at the centre line between the westbound and eastbound lanes. */
export const ROAD_CENTER_Z = ROAD_START_Z + ROAD_ROWS / 2;
/** Offset of each lane centre from the road centre line. */
export const ROAD_LANE_OFFSET = ROAD_ROWS / 4;

/**
 * Lane Z for a travel direction: `+1` (eastbound) uses the south lane, `-1`
 * (westbound) the north lane. Single source for cars, truck legs and render.
 */
export function getRoadLaneZ(direction: 1 | -1): number {
  return ROAD_CENTER_Z + direction * ROAD_LANE_OFFSET;
}

/**
 * Envelope for the whole island: farm yard, the widest possible side apron and
 * the customer pavement / road rows south of the farm fence. The road-side
 * edge has no apron past the road, so the envelope ends at the road's outer
 * edge. Individual seeds use a subset of this envelope.
 */
export const FARM_MAP_TILE_EXTENTS = {
  minTX: FARM_TILE_BOUNDS.minTX - MAX_APRON_DEPTH - ROAD_END_EXTRA_TILES,
  maxTX: FARM_TILE_BOUNDS.maxTX + MAX_APRON_DEPTH + ROAD_END_EXTRA_TILES,
  minTZ: FARM_TILE_BOUNDS.minTZ,
  maxTZ: FARM_TILE_BOUNDS.maxTZ + CUSTOMER_AREA_ROWS,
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

/** Truck gate strip occupying the top 0.2 tile of the crosswalk cell. */
export const TRUCK_GATE_TILE_RECT: TileRect = {
  tx: GATE_TILE_RECT.tx,
  tz: GATE_TILE_RECT.tz,
  tw: GATE_TILE_RECT.tw,
  td: FENCE_STRIP_TILES,
};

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
    // North fence sits on the top 0.2 tile of the wheat row, full farm width.
    id: 'fence-north',
    tx: FARM_TILE_BOUNDS.minTX - FENCE_STRIP_TILES,
    tz: FARM_TILE_BOUNDS.minTZ,
    tw: FARM_TILE_BOUNDS.maxTX - FARM_TILE_BOUNDS.minTX + FENCE_STRIP_TILES * 2,
    td: FENCE_STRIP_TILES,
  },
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
