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
  minTX: -14,
  minTZ: -10,
  maxTX: 14,
  maxTZ: 10,
} as const;

export const TILE_PLACEMENTS = {
  coop1: { tx: -1, tz: -6, tw: 4, td: 4 },
  coop2: { tx: 7, tz: -6, tw: 4, td: 4 },
  coop3: { tx: 9, tz: 0, tw: 4, td: 4 },
  barn: { tx: -13, tz: 0, tw: 4, td: 3 },
  silo: { tx: -7, tz: 0, tw: 2, td: 2 },
  bakery: { tx: -2, tz: 0, tw: 2, td: 2 },
  dairy: { tx: -13, tz: 4, tw: 4, td: 3 },
  pond: { tx: 9, tz: 5, tw: 5, td: 3 },
  stand: { tx: -2, tz: 8, tw: 3, td: 2 },
  trash: { tx: -8, tz: 3, tw: 1, td: 1 },
  datacenter: { tx: -13, tz: -6, tw: 5, td: 5 },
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
  'upgrade-worker': { tx: 1, tz: 2 },
  'upgrade-market': { tx: -1, tz: 4 },
  'upgrade-kitchen': { tx: -8, tz: 1 },
  'upgrade-queue': { tx: -3, tz: 7 },
  'upgrade-coldCellar': { tx: -7, tz: 4 },
  'upgrade-irrigation': { tx: -4, tz: -7 },
  'upgrade-guardDog': { tx: 2, tz: -1 },
  'upgrade-marketing': { tx: -5, tz: 7 },
  'upgrade-bakery': { tx: -1, tz: 2 },
  'upgrade-dairy': { tx: -11, tz: 3 },
  'automation-autoCollector': { tx: 4, tz: -1 },
  'automation-autoCook': { tx: -8, tz: 0 },
  'automation-marketRunner': { tx: 2, tz: 4 },
  'automation-autoTrash': { tx: -9, tz: 2 },
  'automation-farmhand': { tx: -2, tz: -7 },
  'automation-harvester': { tx: -1, tz: -7 },
  'tool-scythe': { tx: -5, tz: 2 },
  silo: { tx: -6, tz: 2 },
  bakery: { tx: -2, tz: 2 },
  dairy: { tx: -12, tz: 3 },
};

/** Dirt path strips: each rect is tile aligned and connects the whole yard. */
export const TILE_PATH_RECTS: readonly TileRect[] = [
  // Cornfield track covering both clump rows and the field-edge action rows.
  { tx: -14, tz: -10, tw: 28, td: 4 },
  // Northern east-west corridor south of the data center and coop pads.
  { tx: -14, tz: -1, tw: 28, td: 1 },
  // Vertical links from the corn track down to the north corridor.
  { tx: -8, tz: -6, tw: 1, td: 6 },
  { tx: 4, tz: -6, tw: 1, td: 6 },
  { tx: 12, tz: -6, tw: 1, td: 6 },
  // Coop pad rows sitting on the tile rows south of each yard.
  { tx: -1, tz: -2, tw: 4, td: 1 },
  { tx: 7, tz: -2, tw: 4, td: 1 },
  // Main north-south spine from the corridor to the stand frontage.
  { tx: 0, tz: -1, tw: 1, td: 9 },
  // Path along the barn's kitchen-window wall.
  { tx: -9, tz: 0, tw: 1, td: 4 },
  // Middle frontage row serving the silo, scythe and bakery pads.
  { tx: -9, tz: 2, tw: 18, td: 1 },
  // Dairy north frontage row connecting the barn lane to the dairy pad.
  { tx: -13, tz: 3, tw: 5, td: 1 },
  // East-west walkway serving the coop-3 pad row and central upgrades.
  { tx: -9, tz: 4, tw: 22, td: 1 },
  // West link from the middle walkway down to the south yard.
  { tx: -9, tz: 4, tw: 1, td: 3 },
  // Mid-south rows serving the cold cellar, trash yard and west upgrades.
  { tx: -9, tz: 6, tw: 14, td: 1 },
  // South walkway past the stand, market pads and west yards.
  { tx: -9, tz: 7, tw: 14, td: 1 },
  // Coop-3 pad row (also part of the east-west walkway).
  { tx: 9, tz: 4, tw: 4, td: 1 },
  // Dirt tile under the east-side next data-center pad.
  { tx: -8, tz: -4, tw: 1, td: 1 },
  // One dirt tile under every 1×1 purchase pad.
  ...Object.values(PAD_TILES).map((tile) => ({
    tx: tile.tx,
    tz: tile.tz,
    tw: 1,
    td: 1,
  })),
];

export const SKYSCRAPER_FIRST_PAD_TILE: TilePoint = { tx: -11, tz: -4 };
export const SKYSCRAPER_NEXT_PAD_TILE: TilePoint = { tx: -8, tz: -4 };

/** Small unlockable prop tiles for the new upgrade tracks. */
export const UPGRADE_PROP_TILES = {
  coldCellar: { tx: -6, tz: 5 },
  irrigation: { tx: -4, tz: -6 },
  guardDog: { tx: 3, tz: -2 },
  marketing: { tx: -5, tz: 8 },
  bakery: { tx: -3, tz: 0 },
  dairy: { tx: -11, tz: 7 },
} as const satisfies Record<string, TilePoint>;

export type UpgradePropId = keyof typeof UPGRADE_PROP_TILES;

export const WORKER_START_TILE: TilePoint = { tx: 0, tz: 1 };
export const HARVESTER_HOME_TILE: TilePoint = { tx: -1, tz: -7 };
export const BARN_SILO_POINT_TILE: TilePoint = { tx: -6, tz: 2 };
export const BARN_POINT_TILE: TilePoint = { tx: -9, tz: 1 };
export const CORN_FIELD_ACTION_TILE: TilePoint = { tx: 0, tz: -7 };
export const TRASH_POINT_TILE: TilePoint = { tx: -8, tz: 2 };
export const DAIRY_GATE_TILE: TilePoint = { tx: -12, tz: 3 };
export const STAND_POINT_TILE: TilePoint = { tx: 0, tz: 7 };
export const AUTO_COLLECTOR_HOME_TILE: TilePoint = { tx: 4, tz: -1 };
export const AUTO_TRASH_HOME_TILE: TilePoint = { tx: -9, tz: 2 };
export const KITCHEN_POINT_TILE: TilePoint = { tx: -9, tz: 1 };

/** Corn clumps sit on two tile rows north of the cornfield track edge. */
export const CORN_CLUMP_TILE_ROWS: readonly number[] = [-10, -9];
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
  { tx: 13, tz: 3, rotationY: Math.PI / 2 },
  { tx: -7, tz: -5, rotationY: Math.PI },
  { tx: 13, tz: -5, rotationY: 0 },
];

export const WILDFLOWER_TILES: readonly TilePoint[] = [
  { tx: -3, tz: -6 },
  { tx: -5, tz: -6 },
  { tx: 5, tz: -5 },
  { tx: 13, tz: 0 },
  { tx: 8, tz: 5 },
  { tx: 7, tz: 8 },
  { tx: -13, tz: 8 },
  { tx: -10, tz: 7 },
  { tx: 3, tz: -4 },
  { tx: 11, tz: -5 },
];

export const QUEUE_SLOT_TILES: readonly TilePoint[] = Array.from(
  { length: 7 },
  (_, index) => ({ tx: -index, tz: FARM_TILE_BOUNDS.maxTZ }),
);

export function tilePointToWorld(point: TilePoint): { x: number; z: number } {
  return tileCenter(point.tx, point.tz);
}
