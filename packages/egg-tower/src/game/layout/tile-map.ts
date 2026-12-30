import type { TilePoint, TileRect } from './grid';

/**
 * Authored tile map for the whole farm. Every building, pad, path strip and
 * prop footprint lives on the 1×1 tile grid; world-space helpers in
 * `src/game/layout/positions.ts` and friends derive their positions and collision rectangles from this table.
 *
 * Farm bounds use half-open tile coordinates: `x ∈ [minTX, maxTX)` and
 * `z ∈ [minTZ, maxTZ)`. The south fence sits on `tz = maxTZ`.
 */
export const FARM_TILE_BOUNDS = {
  minTX: -14,
  minTZ: -10,
  maxTX: 14,
  maxTZ: 14,
} as const;

export const TILE_PLACEMENTS = {
  wheatField: { tx: -14, tz: -10, tw: 28, td: 5 },
  datacenter: { tx: -13, tz: -4, tw: 5, td: 5 },
  silo: { tx: -2, tz: -3, tw: 2, td: 2 },
  chickenArea: { tx: 5, tz: 0, tw: 8, td: 6 },
  chickenCoop: { tx: 5, tz: 0, tw: 3, td: 3 },
  bushes: { tx: -13, tz: 1, tw: 5, td: 1 },
  barn: { tx: -13, tz: 3, tw: 5, td: 3 },
  coldCellar: { tx: -1, tz: 3, tw: 1, td: 2 },
  bakery: { tx: 0, tz: 3, tw: 2, td: 2 },
  cattleArea: { tx: -13, tz: 6, tw: 5, td: 4 },
  pond: { tx: 5, tz: 7, tw: 8, td: 6 },
  pier: { tx: 4, tz: 9, tw: 4, td: 1 },
  stand: { tx: -6, tz: 12, tw: 3, td: 2 },
  trash: { tx: 3, tz: 13, tw: 1, td: 1 },
  truckParked: { tx: 0, tz: 11, tw: 2, td: 3 },
  truckLane: { tx: 0, tz: 11, tw: 2, td: 3 },
} as const satisfies Record<string, TileRect>;

/** The single fenced chicken yard on the map (8×6 tiles). */
export const COOP_TILE_RECTS: readonly TileRect[] = [
  TILE_PLACEMENTS.chickenArea,
];

/** The 3×3 coop house overlay inside the north-west corner of the yard. */
export const COOP_HOUSE_TILE_RECT: TileRect = TILE_PLACEMENTS.chickenCoop;

/** Two-tile crosswalk/gate strip south of the truck parking lane. */
export const GATE_TILE_RECT: TileRect = { tx: 0, tz: 14, tw: 2, td: 1 };

/** 2-tile fence gap south of the truck lane. */
export const GATE_GAP_TILES = {
  halfWidth: GATE_TILE_RECT.tw / 2,
} as const;

/** Target-map gate tiles for the two fenced yards. */
export const CHICKEN_GATE_TILE: TilePoint = { tx: 4, tz: 4 };
export const CATTLE_GATE_TILE: TilePoint = { tx: -8, tz: 7 };

/**
 * Lamp name keys, one per post in `LAMP_TILE_POSTS` order. Keys resolve to
 * localized location names (`station.lamps.<key>`) in the HUD and on pads.
 */
export const LAMP_NAME_KEYS = [
  'marketStand',
  'cattleGate',
  'northPath',
  'siloCorner',
  'chickenCorner',
  'bakery',
  'truckGate',
  'trashCorner',
] as const;

export type LampNameKey = (typeof LAMP_NAME_KEYS)[number];

/** Lamp posts and their purchase pads share one 1×1 target-map cell. */
export const LAMP_TILE_POSTS: readonly {
  tx: number;
  tz: number;
  rotationY: number;
}[] = [
  { tx: -7, tz: 13, rotationY: 0 }, // market stand
  { tx: -6, tz: 8, rotationY: -Math.PI / 2 }, // cattle gate
  { tx: -6, tz: 1, rotationY: Math.PI }, // north path
  { tx: -6, tz: -1, rotationY: 0 }, // silo corner
  { tx: 2, tz: 1, rotationY: Math.PI / 2 }, // chicken corner
  { tx: 1, tz: 5, rotationY: 0 }, // bakery
  { tx: -1, tz: 11, rotationY: Math.PI }, // truck gate
  { tx: 2, tz: 11, rotationY: 0 }, // trash corner
];

/** Localization key suffix for a lamp index (`lamp-0` -> `marketStand`). */
export function lampNameKey(index: number): LampNameKey | null {
  return LAMP_NAME_KEYS[index] ?? null;
}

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
  'well-irrigation': { tx: -6, tz: -5 },
  'upgrade-harvester': { tx: -3, tz: -2 },
  'automation-feeder': { tx: 0, tz: -2 },
  'tool-scythe': { tx: -3, tz: -1 },
  'upgrade-silo': { tx: -2, tz: -1 },
  'datacenter-block': { tx: -8, tz: 0 },
  // Storage pads.
  'egg-storage-1': { tx: 4, tz: 0 },
  'egg-storage-2': { tx: 4, tz: 1 },
  'upgrade-coop': { tx: 4, tz: 2 },
  'bread-storage-1': { tx: 2, tz: 3 },
  'bread-storage-2': { tx: 2, tz: 4 },
  'milk-storage-1': { tx: -8, tz: 8 },
  'milk-storage-2': { tx: -8, tz: 9 },
  // Pond life and feeding.
  duck: { tx: -8, tz: 12 },
  fish: { tx: -8, tz: 13 },
  // Actions and one-time upgrades.
  sleep: { tx: -8, tz: 3 },
  'dog-house': { tx: -3, tz: 3 },
  'upgrade-kitchen': { tx: -8, tz: 5 },
  'upgrade-coldCellar': { tx: -1, tz: 5 },
  'add-hen': { tx: 4, tz: 5 },
  'request-truck': { tx: -1, tz: 12 },
  'upgrade-trash': { tx: 3, tz: 12 },
  cow: { tx: 13, tz: 4 },
  // Automation hires.
  'automation-autoCollector': { tx: -11, tz: 12 },
  'automation-autoCook': { tx: -1, tz: 8 },
  'automation-marketRunner': { tx: -7, tz: 12 },
  'automation-autoTrash': { tx: 4, tz: 12 },
  'automation-cat': { tx: -9, tz: 12 },
  'automation-milkHand': { tx: -3, tz: 12 },
  'automation-shopkeeper': { tx: -2, tz: 13 },
  // One-time camp additions.
  dog: { tx: -2, tz: 12 },
  // Campaign.
  marketing: { tx: -10, tz: 12 },
  ...LAMP_PAD_TILES,
};

/**
 * Authored dirt walkways from the target farm map. Only the map's own path
 * strips live here: pads, gates and work points sit beside or off the dirt and
 * employee routing snaps to the nearest walkable dirt cell.
 */
export const TILE_PATH_SEGMENTS = [
  { id: 'path-north-link', tx: -7, tz: -5, tw: 1, td: 5 },
  { id: 'path-north-stub', tx: -1, tz: -1, tw: 1, td: 1 },
  { id: 'path-north-walk', tx: -7, tz: 0, tw: 11, td: 1 },
  { id: 'path-west-link', tx: -7, tz: 1, tw: 1, td: 8 },
  { id: 'path-west-spur', tx: -8, tz: 4, tw: 1, td: 1 },
  { id: 'path-east-link', tx: 3, tz: 1, tw: 1, td: 8 },
  { id: 'path-central-spine', tx: 0, tz: 5, tw: 1, td: 4 },
  { id: 'path-south-walk', tx: -7, tz: 9, tw: 11, td: 1 },
  { id: 'path-trash-link', tx: 3, tz: 9, tw: 1, td: 4 },
  { id: 'path-stand-approach', tx: -5, tz: 10, tw: 1, td: 2 },
] as const;

export const TILE_PATH_RECTS: readonly TileRect[] = TILE_PATH_SEGMENTS.map(
  ({ tx, tz, tw, td }) => ({ tx, tz, tw, td }),
);

export const DATA_CENTER_NEXT_PAD_TILE: TilePoint = { tx: -8, tz: 0 };

/** Small unlockable prop tiles for the newer upgrade tracks. */
export const UPGRADE_PROP_TILES = {
  coldCellar: { tx: -1, tz: 3 },
  irrigation: { tx: -6, tz: -5 },
  guardDog: { tx: -3, tz: 3 },
  bakery: { tx: 2, tz: 4 },
  dairy: { tx: -8, tz: 10 },
} as const satisfies Record<string, TilePoint>;

export type UpgradePropId = keyof typeof UPGRADE_PROP_TILES;

/** Feed spot at the far (east) end of the pier; paid with 1 carried wheat. */
export const POND_FEED_TILE: TilePoint = { tx: 7, tz: 9 };
export const PLAYER_SPAWN_TILE: TilePoint = { tx: 1, tz: 8 };
export const WORKER_START_TILE: TilePoint = PLAYER_SPAWN_TILE;
export const HARVESTER_HOME_TILE: TilePoint = { tx: -3, tz: -2 };
/** Dirt stub south of the silo on the north walkway. */
export const BARN_SILO_POINT_TILE: TilePoint = { tx: -1, tz: -1 };
/** Path tile beside the barn's east wall (kitchen window side). */
export const BARN_POINT_TILE: TilePoint = { tx: -8, tz: 4 };
export const KITCHEN_POINT_TILE: TilePoint = BARN_POINT_TILE;
/** Dirt path entrance to the wheat field. */
export const WHEAT_FIELD_ACTION_TILE: TilePoint = { tx: -7, tz: -5 };
export const TRASH_POINT_TILE: TilePoint = { tx: 3, tz: 12 };
export const DAIRY_GATE_TILE: TilePoint = { tx: -8, tz: 7 };
export const STAND_POINT_TILE: TilePoint = { tx: -5, tz: 11 };
/** Path tile beside the chicken gate where hired helpers collect eggs. */
export const COOP_FRONT_POINT_TILE: TilePoint = { tx: 4, tz: 4 };
export const AUTO_COLLECTOR_HOME_TILE: TilePoint = COOP_FRONT_POINT_TILE;
export const AUTO_TRASH_HOME_TILE: TilePoint = { tx: 4, tz: 12 };

/** Wheat clumps fill the whole 5-row wheat field, one per tile. */
export const WHEAT_CLUMP_TILE_ROWS: readonly number[] = [-10, -9, -8, -7, -6];
export const WHEAT_CLUMP_TILE_COLS: readonly number[] = Array.from(
  { length: TILE_PLACEMENTS.wheatField.tw },
  (_, index) => TILE_PLACEMENTS.wheatField.tx + index,
);

export const WILDFLOWER_TILES: readonly TilePoint[] = [
  { tx: -3, tz: -4 },
  { tx: 13, tz: -3 },
  { tx: -13, tz: 1 },
  { tx: -10, tz: 2 },
  { tx: 13, tz: 4 },
  { tx: -12, tz: 11 },
  { tx: -10, tz: 10 },
  { tx: 4, tz: 11 },
  { tx: 4, tz: 7 },
  { tx: -4, tz: -4 },
];
