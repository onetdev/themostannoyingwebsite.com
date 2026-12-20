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
  minTX: -16,
  minTZ: -16,
  maxTX: 16,
  maxTZ: 10,
} as const;

export const TILE_PLACEMENTS = {
  coop1: { tx: -1, tz: -11, tw: 4, td: 4 },
  coop2: { tx: 7, tz: -11, tw: 4, td: 4 },
  coop3: { tx: 9, tz: -1, tw: 4, td: 4 },
  barn: { tx: -14, tz: -3, tw: 4, td: 3 },
  silo: { tx: -7, tz: -3, tw: 2, td: 2 },
  bakery: { tx: -2, tz: -3, tw: 2, td: 2 },
  dairy: { tx: -14, tz: 3, tw: 4, td: 3 },
  pond: { tx: 9, tz: 5, tw: 5, td: 3 },
  stand: { tx: -2, tz: 8, tw: 3, td: 2 },
  trash: { tx: -9, tz: 1, tw: 1, td: 1 },
  datacenter: { tx: -14, tz: -11, tw: 5, td: 5 },
  truckParked: { tx: 5, tz: 7, tw: 2, td: 3 },
  truckLane: { tx: 5, tz: 7, tw: 2, td: 3 },
} as const satisfies Record<string, TileRect>;

export type TilePlacementId = keyof typeof TILE_PLACEMENTS;

export const COOP_TILE_RECTS: readonly TileRect[] = [
  TILE_PLACEMENTS.coop1,
  TILE_PLACEMENTS.coop2,
  TILE_PLACEMENTS.coop3,
];

export const GATE_TILE_RECT: TileRect = { tx: 5, tz: 9, tw: 2, td: 1 };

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
  'upgrade-worker': { tx: 1, tz: 1 },
  'upgrade-market': { tx: -1, tz: 4 },
  'upgrade-kitchen': { tx: -9, tz: -2 },
  'upgrade-queue': { tx: -3, tz: 7 },
  'automation-autoCollector': { tx: 4, tz: -6 },
  'automation-autoCook': { tx: -8, tz: -1 },
  'automation-marketRunner': { tx: 2, tz: 4 },
  'automation-autoTrash': { tx: -10, tz: 2 },
  'automation-farmhand': { tx: -2, tz: -9 },
  'tool-scythe': { tx: -4, tz: 4 },
  silo: { tx: -6, tz: -1 },
  bakery: { tx: -2, tz: -1 },
  dairy: { tx: -13, tz: 2 },
};

/** Dirt path strips: each rect is tile aligned and connects the whole yard. */
export const TILE_PATH_RECTS: readonly TileRect[] = [
  // Cornfield track covering both clump rows and the field-edge action row.
  { tx: -15, tz: -16, tw: 30, td: 4 },
  // Northern east-west corridor south of the data center and coop pads.
  { tx: -15, tz: -6, tw: 30, td: 1 },
  // Vertical links from the corn track down to the north corridor.
  { tx: -9, tz: -13, tw: 1, td: 8 },
  { tx: -2, tz: -13, tw: 1, td: 8 },
  { tx: 4, tz: -13, tw: 1, td: 8 },
  { tx: 12, tz: -13, tw: 1, td: 8 },
  // Coop pad rows sitting on the tile row south of each yard.
  { tx: -1, tz: -7, tw: 4, td: 1 },
  { tx: 7, tz: -7, tw: 4, td: 1 },
  { tx: 9, tz: 3, tw: 4, td: 1 },
  // Main north-south spine from the corridor to the stand frontage.
  { tx: 0, tz: -6, tw: 1, td: 14 },
  // Path along the barn's kitchen-window wall.
  { tx: -10, tz: -3, tw: 1, td: 4 },
  // Middle frontage row serving the silo and bakery pads.
  { tx: -10, tz: -1, tw: 19, td: 1 },
  // Barn frontage row from the west edge to the center spine.
  { tx: -14, tz: 0, tw: 16, td: 1 },
  // Trash row around the bin, auto-trash pad and the collectors' home tile.
  { tx: -11, tz: 1, tw: 4, td: 1 },
  // West link from the barn frontage down to the dairy frontage.
  { tx: -12, tz: 0, tw: 1, td: 3 },
  // Dairy frontage row north of the pasture.
  { tx: -14, tz: 2, tw: 7, td: 1 },
  // Link from the dairy frontage past the trash yard down to the walkway.
  { tx: -10, tz: 2, tw: 1, td: 4 },
  // East-west walkway serving the market pads and coop-3 pad row.
  { tx: -4, tz: 4, tw: 14, td: 1 },
  // South walkway past the stand, trash bin and west yards.
  { tx: -10, tz: 6, tw: 15, td: 1 },
  // One dirt tile under every 1×1 purchase pad.
  ...Object.values(PAD_TILES).map((tile) => ({
    tx: tile.tx,
    tz: tile.tz,
    tw: 1,
    td: 1,
  })),
];

export const SKYSCRAPER_FIRST_PAD_TILE: TilePoint = { tx: -12, tz: -9 };
export const SKYSCRAPER_NEXT_PAD_TILE: TilePoint = { tx: -12, tz: -6 };

export const WORKER_START_TILE: TilePoint = { tx: 0, tz: 1 };
export const BARN_SILO_POINT_TILE: TilePoint = { tx: -6, tz: -1 };
export const BARN_POINT_TILE: TilePoint = { tx: -10, tz: -2 };
export const CORN_FIELD_ACTION_TILE: TilePoint = { tx: 0, tz: -13 };
export const TRASH_POINT_TILE: TilePoint = { tx: -9, tz: 2 };
export const DAIRY_GATE_TILE: TilePoint = { tx: -13, tz: 2 };
export const STAND_POINT_TILE: TilePoint = { tx: 0, tz: 7 };
export const AUTO_COLLECTOR_HOME_TILE: TilePoint = { tx: 4, tz: -6 };
export const AUTO_TRASH_HOME_TILE: TilePoint = { tx: -10, tz: 2 };
export const KITCHEN_POINT_TILE: TilePoint = { tx: -10, tz: -2 };

/** Corn clumps sit on two tile rows north of the cornfield track edge. */
export const CORN_CLUMP_TILE_ROWS: readonly number[] = [-15, -14];
export const CORN_CLUMP_TILE_COLS: readonly number[] = [
  -8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8,
];

export const LAMP_TILE_POSTS: readonly {
  tx: number;
  tz: number;
  rotationY: number;
}[] = [
  { tx: 3, tz: 5, rotationY: 0 },
  { tx: 4, tz: 8, rotationY: -Math.PI / 2 },
  { tx: -2, tz: 5, rotationY: 0 },
  { tx: 4, tz: 1, rotationY: Math.PI },
  { tx: -13, tz: 7, rotationY: 0 },
  { tx: 14, tz: 3, rotationY: Math.PI / 2 },
  { tx: -8, tz: -5, rotationY: Math.PI },
  { tx: 13, tz: -9, rotationY: 0 },
];

export const WILDFLOWER_TILES: readonly TilePoint[] = [
  { tx: -12, tz: 1 },
  { tx: -10, tz: 4 },
  { tx: 14, tz: 0 },
  { tx: 14, tz: 7 },
  { tx: -14, tz: 8 },
  { tx: 3, tz: -5 },
  { tx: 8, tz: -4 },
  { tx: 14, tz: 5 },
  { tx: -15, tz: -11 },
  { tx: 14, tz: -10 },
];

export const QUEUE_SLOT_TILES: readonly TilePoint[] = Array.from(
  { length: 7 },
  (_, index) => ({ tx: -index, tz: FARM_TILE_BOUNDS.maxTZ }),
);

export function tilePointToWorld(point: TilePoint): { x: number; z: number } {
  return tileCenter(point.tx, point.tz);
}
