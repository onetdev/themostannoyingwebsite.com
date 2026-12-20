import { type TilePoint, type TileRect, tileCenter } from './grid';

/**
 * Authored tile map for the whole farm. Every building, pad, path strip and
 * prop footprint lives on the 1×1 tile grid; world-space helpers in
 * `config.ts` derive their positions and collision rectangles from this table.
 *
 * Farm bounds use half-open tile coordinates: `x ∈ [minTX, maxTX)` and
 * `z ∈ [minTZ, maxTZ)`. The south fence sits on `tz = maxTZ`.
 */
export const FARM_TILE_BOUNDS = {
  minTX: -12,
  minTZ: -12,
  maxTX: 12,
  maxTZ: 6,
} as const;

export const TILE_PLACEMENTS = {
  coop1: { tx: 1, tz: -9, tw: 4, td: 4 },
  coop2: { tx: 6, tz: -9, tw: 4, td: 4 },
  coop3: { tx: 4, tz: -3, tw: 4, td: 4 },
  barn: { tx: -11, tz: -3, tw: 4, td: 3 },
  silo: { tx: -5, tz: -3, tw: 2, td: 2 },
  bakery: { tx: -2, tz: -3, tw: 2, td: 2 },
  dairy: { tx: -11, tz: 2, tw: 4, td: 3 },
  pond: { tx: 5, tz: 2, tw: 5, td: 3 },
  stand: { tx: -1, tz: 4, tw: 3, td: 2 },
  trash: { tx: -6, tz: 1, tw: 1, td: 1 },
  datacenter: { tx: -11, tz: -9, tw: 5, td: 5 },
  truckParked: { tx: 3, tz: 2, tw: 2, td: 3 },
  truckLane: { tx: 3, tz: 2, tw: 2, td: 4 },
} as const satisfies Record<string, TileRect>;

export type TilePlacementId = keyof typeof TILE_PLACEMENTS;

export const COOP_TILE_RECTS: readonly TileRect[] = [
  TILE_PLACEMENTS.coop1,
  TILE_PLACEMENTS.coop2,
  TILE_PLACEMENTS.coop3,
];

export const GATE_TILE_RECT: TileRect = { tx: 3, tz: 5, tw: 2, td: 1 };

/** 2-tile fence gap south of the truck lane. */
export const GATE_GAP_TILES = {
  centerTX: GATE_TILE_RECT.tx + GATE_TILE_RECT.tw / 2,
  halfWidth: GATE_TILE_RECT.tw / 2,
} as const;

export const STAND_GAP_TILES = {
  centerTX: TILE_PLACEMENTS.stand.tx + TILE_PLACEMENTS.stand.tw / 2,
  halfWidth: TILE_PLACEMENTS.stand.tw / 2,
} as const;

/** 1×1 purchase pad tiles keyed by station id. */
export const PAD_TILES: Record<string, TilePoint> = {
  'upgrade-worker': { tx: 1, tz: -2 },
  'upgrade-market': { tx: -2, tz: 2 },
  'upgrade-kitchen': { tx: -6, tz: -2 },
  'upgrade-queue': { tx: -2, tz: 4 },
  'automation-autoCollector': { tx: -1, tz: -5 },
  'automation-autoCook': { tx: -6, tz: -3 },
  'automation-marketRunner': { tx: 1, tz: 2 },
  'automation-autoTrash': { tx: -5, tz: 1 },
  'automation-farmhand': { tx: -1, tz: -9 },
  'tool-scythe': { tx: -4, tz: 2 },
  silo: { tx: -4, tz: -1 },
  bakery: { tx: -2, tz: -1 },
  dairy: { tx: -10, tz: 1 },
};

/** Dirt path strips: each rect is tile aligned and connects the whole yard. */
export const TILE_PATH_RECTS: readonly TileRect[] = [
  // Cornfield track under both clump rows and the field-edge action tile.
  { tx: -11, tz: -12, tw: 23, td: 3 },
  // Northern east-west corridor south of the data center and coop pads.
  { tx: -11, tz: -4, tw: 23, td: 1 },
  // Main north-south spine from the corn track to the stand frontage.
  { tx: 0, tz: -10, tw: 1, td: 14 },
  // Path between coop 1 and coop 2 up to their pad row.
  { tx: 5, tz: -10, tw: 1, td: 6 },
  // Path east of the data-center lot down to the north corridor.
  { tx: -6, tz: -10, tw: 1, td: 7 },
  // Path between the silo and bakery down to the barn frontage.
  { tx: -3, tz: -10, tw: 1, td: 10 },
  // Path along the barn's kitchen-window wall.
  { tx: -7, tz: -4, tw: 1, td: 4 },
  // Middle frontage row serving the silo and bakery pads.
  { tx: -7, tz: -1, tw: 11, td: 1 },
  // Barn frontage row from the west edge to the center spine.
  { tx: -11, tz: 0, tw: 15, td: 1 },
  // Dairy frontage row north of the pasture.
  { tx: -11, tz: 1, tw: 4, td: 1 },
  // West link from the dairy frontage down to the south walkway.
  { tx: -7, tz: 1, tw: 1, td: 3 },
  // Center link from the spine to the coop-3 pad row.
  { tx: 0, tz: 1, tw: 4, td: 1 },
  // South walkway past the stand, trash bin and west yards.
  { tx: -7, tz: 3, tw: 10, td: 1 },
  // Connector linking the barn frontage to the silo pad and south yards.
  { tx: -4, tz: -1, tw: 1, td: 4 },
  { tx: -5, tz: 1, tw: 2, td: 1 },
  // Coop pad rows (the pads sit on these dirt tiles).
  { tx: 1, tz: -5, tw: 4, td: 1 },
  { tx: 6, tz: -5, tw: 4, td: 1 },
  { tx: 4, tz: 1, tw: 4, td: 1 },
  // One dirt tile under every 1×1 purchase pad.
  ...Object.values(PAD_TILES).map((tile) => ({
    tx: tile.tx,
    tz: tile.tz,
    tw: 1,
    td: 1,
  })),
];

export const SKYSCRAPER_FIRST_PAD_TILE: TilePoint = { tx: -9, tz: -7 };
export const SKYSCRAPER_NEXT_PAD_TILE: TilePoint = { tx: -9, tz: -4 };

export const WORKER_START_TILE: TilePoint = { tx: 0, tz: 1 };
export const BARN_SILO_POINT_TILE: TilePoint = { tx: -4, tz: -1 };
export const BARN_POINT_TILE: TilePoint = { tx: -7, tz: -2 };
export const CORN_FIELD_ACTION_TILE: TilePoint = { tx: 0, tz: -10 };
export const TRASH_POINT_TILE: TilePoint = { tx: -7, tz: 1 };
export const DAIRY_GATE_TILE: TilePoint = { tx: -10, tz: 1 };
export const STAND_POINT_TILE: TilePoint = { tx: 0, tz: 3 };
export const AUTO_COLLECTOR_HOME_TILE: TilePoint = { tx: 0, tz: -5 };
export const AUTO_TRASH_HOME_TILE: TilePoint = { tx: -7, tz: 2 };
export const KITCHEN_POINT_TILE: TilePoint = { tx: -7, tz: -2 };

/** Corn clumps sit on two tile rows north of the cornfield track. */
export const CORN_CLUMP_TILE_ROWS: readonly number[] = [-12, -11];
export const CORN_CLUMP_TILE_COLS: readonly number[] = [
  -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6,
];

export const LAMP_TILE_POSTS: readonly {
  tx: number;
  tz: number;
  rotationY: number;
}[] = [
  { tx: 2, tz: 4, rotationY: 0 },
  { tx: 5, tz: 5, rotationY: -Math.PI / 2 },
  { tx: -3, tz: 1, rotationY: 0 },
  { tx: 2, tz: -3, rotationY: Math.PI },
  { tx: -9, tz: 5, rotationY: 0 },
  { tx: 10, tz: 1, rotationY: Math.PI / 2 },
  { tx: -5, tz: -5, rotationY: Math.PI },
  { tx: -4, tz: -9, rotationY: 0 },
];

export const WILDFLOWER_TILES: readonly TilePoint[] = [
  { tx: -10, tz: 0 },
  { tx: -8, tz: 0 },
  { tx: 7, tz: 5 },
  { tx: 9, tz: 5 },
  { tx: 11, tz: 0 },
  { tx: 11, tz: 3 },
  { tx: -11, tz: 1 },
  { tx: 2, tz: 5 },
  { tx: -1, tz: -7 },
  { tx: 10, tz: -4 },
];

export const QUEUE_SLOT_TILES: readonly TilePoint[] = Array.from(
  { length: 7 },
  (_, index) => ({ tx: -index, tz: 6 }),
);

export function tilePointToWorld(point: TilePoint): { x: number; z: number } {
  return tileCenter(point.tx, point.tz);
}
