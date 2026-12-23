import type { TilePoint, TileRect } from './grid';

/**
 * Authored tile map for the whole farm. Every building, pad, path strip and
 * prop footprint lives on the 1×1 tile grid; world-space helpers in
 * `config/layout.ts` and friends derive their positions and collision rectangles from this table.
 *
 * Farm bounds use half-open tile coordinates: `x ∈ [minTX, maxTX)` and
 * `z ∈ [minTZ, maxTZ)`. The south fence sits on `tz = maxTZ`.
 */
export const FARM_TILE_BOUNDS = {
  minTX: -14,
  minTZ: -10,
  maxTX: 14,
  maxTZ: 23,
} as const;

export const TILE_PLACEMENTS = {
  wheatField: { tx: -14, tz: -10, tw: 28, td: 14 },
  datacenter: { tx: -13, tz: 5, tw: 5, td: 5 },
  silo: { tx: -2, tz: 6, tw: 2, td: 2 },
  chickenArea: { tx: 5, tz: 9, tw: 8, td: 6 },
  chickenCoop: { tx: 5, tz: 9, tw: 3, td: 3 },
  bushes: { tx: -13, tz: 10, tw: 5, td: 1 },
  barn: { tx: -13, tz: 12, tw: 5, td: 3 },
  coldCellar: { tx: -1, tz: 12, tw: 1, td: 2 },
  bakery: { tx: 0, tz: 12, tw: 2, td: 2 },
  cattleArea: { tx: -13, tz: 15, tw: 5, td: 4 },
  pond: { tx: 5, tz: 16, tw: 8, td: 6 },
  pier: { tx: 4, tz: 18, tw: 4, td: 1 },
  stand: { tx: -6, tz: 21, tw: 3, td: 2 },
  trash: { tx: 3, tz: 22, tw: 1, td: 1 },
  truckParked: { tx: 0, tz: 20, tw: 2, td: 3 },
  truckLane: { tx: 0, tz: 20, tw: 2, td: 3 },
} as const satisfies Record<string, TileRect>;

/** The single fenced chicken yard on the map (8×6 tiles). */
export const COOP_TILE_RECTS: readonly TileRect[] = [
  TILE_PLACEMENTS.chickenArea,
];

/** The 3×3 coop house overlay inside the north-west corner of the yard. */
export const COOP_HOUSE_TILE_RECT: TileRect = TILE_PLACEMENTS.chickenCoop;

/** Two-tile crosswalk/gate strip south of the truck parking lane. */
export const GATE_TILE_RECT: TileRect = { tx: 0, tz: 23, tw: 2, td: 1 };

/** 2-tile fence gap south of the truck lane. */
export const GATE_GAP_TILES = {
  halfWidth: GATE_TILE_RECT.tw / 2,
} as const;

/** Target-map gate tiles for the two fenced yards. */
export const CHICKEN_GATE_TILE: TilePoint = { tx: 4, tz: 13 };
export const CATTLE_GATE_TILE: TilePoint = { tx: -8, tz: 16 };

/** Lamp posts and their purchase pads share one 1×1 target-map cell. */
export const LAMP_TILE_POSTS: readonly {
  tx: number;
  tz: number;
  rotationY: number;
}[] = [
  { tx: -7, tz: 22, rotationY: 0 },
  { tx: -6, tz: 17, rotationY: -Math.PI / 2 },
  { tx: -6, tz: 10, rotationY: Math.PI },
  { tx: -6, tz: 8, rotationY: 0 },
  { tx: 2, tz: 10, rotationY: Math.PI / 2 },
  { tx: 1, tz: 14, rotationY: 0 },
  { tx: -1, tz: 20, rotationY: Math.PI },
  { tx: 2, tz: 20, rotationY: 0 },
];

export const LAMP_PAD_TILES: Record<string, TilePoint> = Object.fromEntries(
  LAMP_TILE_POSTS.map((post, index) => [
    `lamp-${index}`,
    { tx: post.tx, tz: post.tz },
  ]),
);

/**
 * 1×1 purchase pad tiles keyed by their map cell id. Lamps keep the runtime
 * 0-based ids (`lamp-0..lamp-7`) and are numbered 1-based on the map.
 */
export const PAD_TILES: Record<string, TilePoint> = {
  // Buildings / tools / single-level pads.
  'well-irrigation': { tx: -6, tz: 4 },
  'upgrade-harvester': { tx: -3, tz: 7 },
  'automation-feeder': { tx: 0, tz: 7 },
  'tool-scythe': { tx: -3, tz: 8 },
  'upgrade-silo': { tx: -2, tz: 8 },
  'datacenter-story': { tx: -8, tz: 9 },
  // Storage pads.
  'egg-storage-1': { tx: 4, tz: 9 },
  'egg-storage-2': { tx: 4, tz: 10 },
  'upgrade-coop': { tx: 4, tz: 11 },
  'bread-storage-1': { tx: 2, tz: 12 },
  'bread-storage-2': { tx: 2, tz: 13 },
  'milk-storage-1': { tx: -8, tz: 17 },
  'milk-storage-2': { tx: -8, tz: 18 },
  // Pond life and feeding.
  duck: { tx: -8, tz: 21 },
  fish: { tx: -8, tz: 22 },
  // Actions and one-time upgrades.
  sleep: { tx: -8, tz: 12 },
  'dog-house': { tx: -3, tz: 12 },
  'upgrade-kitchen': { tx: -8, tz: 14 },
  'upgrade-coldCellar': { tx: -1, tz: 14 },
  'add-hen': { tx: 4, tz: 14 },
  'request-truck': { tx: -1, tz: 21 },
  'upgrade-trash': { tx: 3, tz: 21 },
  cow: { tx: 13, tz: 22 },
  // Automation hires.
  'automation-autoCollector': { tx: -11, tz: 21 },
  'automation-autoCook': { tx: -1, tz: 17 },
  'automation-marketRunner': { tx: -7, tz: 21 },
  'automation-autoTrash': { tx: 4, tz: 21 },
  'automation-cat': { tx: -9, tz: 21 },
  // Campaign.
  marketing: { tx: -10, tz: 21 },
  ...LAMP_PAD_TILES,
};

/**
 * Authored dirt walkways from the target farm map. Only the map's own path
 * strips live here: pads, gates and work points sit beside or off the dirt and
 * employee routing snaps to the nearest walkable dirt cell.
 */
export const TILE_PATH_SEGMENTS = [
  { id: 'path-north-link', tx: -7, tz: 4, tw: 1, td: 5 },
  { id: 'path-north-stub', tx: -1, tz: 8, tw: 1, td: 1 },
  { id: 'path-north-walk', tx: -7, tz: 9, tw: 11, td: 1 },
  { id: 'path-west-link', tx: -7, tz: 10, tw: 1, td: 8 },
  { id: 'path-west-spur', tx: -8, tz: 13, tw: 1, td: 1 },
  { id: 'path-east-link', tx: 3, tz: 10, tw: 1, td: 8 },
  { id: 'path-central-spine', tx: 0, tz: 14, tw: 1, td: 4 },
  { id: 'path-south-walk', tx: -7, tz: 18, tw: 11, td: 1 },
  { id: 'path-trash-link', tx: 3, tz: 18, tw: 1, td: 4 },
  { id: 'path-stand-approach', tx: -5, tz: 19, tw: 1, td: 2 },
] as const;

export const TILE_PATH_RECTS: readonly TileRect[] = TILE_PATH_SEGMENTS.map(
  ({ tx, tz, tw, td }) => ({ tx, tz, tw, td }),
);

export const DATA_CENTER_NEXT_PAD_TILE: TilePoint = { tx: -8, tz: 9 };

/** Small unlockable prop tiles for the newer upgrade tracks. */
export const UPGRADE_PROP_TILES = {
  coldCellar: { tx: -1, tz: 12 },
  irrigation: { tx: -6, tz: 4 },
  guardDog: { tx: -3, tz: 12 },
  bakery: { tx: 2, tz: 13 },
  dairy: { tx: -8, tz: 19 },
} as const satisfies Record<string, TilePoint>;

export type UpgradePropId = keyof typeof UPGRADE_PROP_TILES;

/** Feed spot at the far (east) end of the pier; paid with 1 carried wheat. */
export const POND_FEED_TILE: TilePoint = { tx: 7, tz: 18 };
export const PLAYER_SPAWN_TILE: TilePoint = { tx: 1, tz: 17 };
export const WORKER_START_TILE: TilePoint = PLAYER_SPAWN_TILE;
export const HARVESTER_HOME_TILE: TilePoint = { tx: -3, tz: 7 };
/** Dirt stub south of the silo on the north walkway. */
export const BARN_SILO_POINT_TILE: TilePoint = { tx: -1, tz: 8 };
/** Path tile beside the barn's east wall (kitchen window side). */
export const BARN_POINT_TILE: TilePoint = { tx: -8, tz: 13 };
export const KITCHEN_POINT_TILE: TilePoint = BARN_POINT_TILE;
/** Dirt path entrance to the wheat field. */
export const WHEAT_FIELD_ACTION_TILE: TilePoint = { tx: -7, tz: 4 };
export const TRASH_POINT_TILE: TilePoint = { tx: 3, tz: 21 };
export const DAIRY_GATE_TILE: TilePoint = { tx: -8, tz: 16 };
export const STAND_POINT_TILE: TilePoint = { tx: -5, tz: 20 };
/** Path tile beside the chicken gate where hired helpers collect eggs. */
export const COOP_FRONT_POINT_TILE: TilePoint = { tx: 4, tz: 13 };
export const AUTO_COLLECTOR_HOME_TILE: TilePoint = COOP_FRONT_POINT_TILE;
export const AUTO_TRASH_HOME_TILE: TilePoint = { tx: 4, tz: 21 };

/** Wheat clumps sit on two tile rows inside the northern wheat field. */
export const WHEAT_CLUMP_TILE_ROWS: readonly number[] = [-10, -9];
export const WHEAT_CLUMP_TILE_COLS: readonly number[] = [
  -8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8,
];

export const WILDFLOWER_TILES: readonly TilePoint[] = [
  { tx: -3, tz: 5 },
  { tx: 13, tz: 6 },
  { tx: -13, tz: 10 },
  { tx: -10, tz: 11 },
  { tx: 13, tz: 13 },
  { tx: -12, tz: 20 },
  { tx: -10, tz: 19 },
  { tx: 4, tz: 20 },
  { tx: 4, tz: 16 },
  { tx: -4, tz: 5 },
];
