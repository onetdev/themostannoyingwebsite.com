import { EGG_TOWER_CONFIG } from '#/config';
import {
  TILE_SIZE,
  type TilePoint,
  type TileRect,
  tileCenter,
  tileCenterZ,
  tileRectCenter,
  tileRectToWorld,
} from '#/game/layout/grid';
import {
  DEFAULT_ISLAND_SEED,
  generateIslandLayout,
  getCustomerTravelSpan,
} from '#/game/layout/island-layout';
import {
  BARN_POINT_TILE,
  BARN_SILO_POINT_TILE,
  COOP_FRONT_POINT_TILE,
  COOP_HOUSE_TILE_RECT,
  COOP_TILE_RECTS,
  DAIRY_GATE_TILE,
  FARM_TILE_BOUNDS,
  GATE_GAP_TILES,
  KITCHEN_POINT_TILE,
  PAD_TILES,
  PLAYER_SPAWN_TILE,
  POND_FEED_TILE,
  STAND_POINT_TILE,
  TILE_PLACEMENTS,
  TRASH_POINT_TILE,
  WHEAT_FIELD_ACTION_TILE,
  WORKER_START_TILE,
} from '#/game/layout/tile-map';
import type { Vec2 } from '#/game/types';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type WorldRect = ColliderBox;

/** Converts a tile rectangle to its world-space axis-aligned bounds. */
export function tileRectWorld(rect: TileRect): WorldRect {
  return tileRectToWorld(rect);
}

function tileRectCenterWorld(rect: TileRect): Vec2 {
  return tileRectCenter(rect);
}

export function pointAtTile(point: TilePoint): Vec2 {
  return tileCenter(point.tx, point.tz);
}

const COOP_RECTS = COOP_TILE_RECTS;
const COOP_WORLD_RECTS = COOP_RECTS.map((rect) => tileRectWorld(rect));
const POND_RECT = tileRectWorld(TILE_PLACEMENTS.pond);
const COOP_HOUSE_RECT = tileRectWorld(COOP_HOUSE_TILE_RECT);

/** World-space center of the single coop's 8×6 fenced chicken yard. */
function coopYardCenter(index: number): Vec2 {
  const rect = COOP_WORLD_RECTS[index];
  if (!rect) {
    return { x: 0, z: 0 };
  }
  return {
    x: (rect.minX + rect.maxX) / 2,
    z: (rect.minZ + rect.maxZ) / 2,
  };
}

/**
 * Open fenced yard where chickens wander. Local coordinates are relative to the
 * yard center; the 3×3 hen house sits in the north-west corner of the yard.
 */
export const COOP_YARD_ROAM = {
  minX: -3.8,
  maxX: 3.8,
  minZ: -2.8,
  maxZ: 2.8,
} as const;

// Standing on a purchase pad (plot outline or station pad) moves wallet money
// into that purchase's bank at this dollar-per-second rate.
export const COOP_PLOT_HALF_WIDTH = 4;
export const COOP_PLOT_HALF_DEPTH = 3;
export const COOP_HOUSE_WORLD_RECT = COOP_HOUSE_RECT;

/**
 * Exact hen-house footprint local to the coop center (the authored 3×3
 * `chickenCoop` tile in the yard's north-west corner). This is the single
 * source for player collision, chicken avoidance and the exported map, so the
 * +Z/south edge of the house always opens onto the west yard gate at tile
 * (4, 13).
 */
export const COOP_HOUSE_LOCAL_BOX: ColliderBox = {
  minX: COOP_HOUSE_RECT.minX - coopYardCenter(0).x,
  maxX: COOP_HOUSE_RECT.maxX - coopYardCenter(0).x,
  minZ: COOP_HOUSE_RECT.minZ - coopYardCenter(0).z,
  maxZ: COOP_HOUSE_RECT.maxZ - coopYardCenter(0).z,
};
/**
 * Local offset that moves the authored GLB house (which is modelled around
 * its own origin) onto the centre of the 3×3 `chickenCoop` tile. Rendering,
 * collision and the exported map therefore describe the same building.
 */
export const COOP_HOUSE_MODEL_OFFSET = {
  x: (COOP_HOUSE_LOCAL_BOX.minX + COOP_HOUSE_LOCAL_BOX.maxX) / 2,
  z: (COOP_HOUSE_LOCAL_BOX.minZ + COOP_HOUSE_LOCAL_BOX.maxZ) / 2,
} as const;
const economyConfig = EGG_TOWER_CONFIG.economy;
const simulationConfig = EGG_TOWER_CONFIG.simulation;

export const PURCHASE_BANK_BASE_RATE = economyConfig.purchaseBankBaseRate;
/** Purchase bank rate is flat ($12/s); the per-worker bonus is 0. */
export const PURCHASE_BANK_RATE_PER_WORKER_LEVEL =
  economyConfig.purchaseBankRatePerWorkerLevel;
export const PURCHASE_DWELL_SECONDS = economyConfig.purchaseDwellSeconds;
// Standing on an active pad ramps the top-up rate over time; the ramp now
// reaches its cap much sooner so upgrades feel snappier.
export const PURCHASE_BANK_RAMP_PER_SECOND =
  economyConfig.purchaseBankRampPerSecond;
export const PURCHASE_BANK_RAMP_MAX_MULTIPLIER =
  economyConfig.purchaseBankRampMaxMultiplier;
// Any purchase with enough wallet cash completes within this many seconds of
// standing on its pad (including the dwell delay).
export const PURCHASE_MAX_COMPLETE_SECONDS =
  economyConfig.purchaseMaxCompleteSeconds;

export function getPurchaseBankRampMultiplier(activeSeconds: number): number {
  const safeSeconds = Math.max(0, activeSeconds);
  return Math.min(
    PURCHASE_BANK_RAMP_MAX_MULTIPLIER,
    1 + safeSeconds * PURCHASE_BANK_RAMP_PER_SECOND,
  );
}

export const FARM_BOUNDS = {
  minX: FARM_TILE_BOUNDS.minTX * TILE_SIZE,
  maxX: FARM_TILE_BOUNDS.maxTX * TILE_SIZE,
  minZ: FARM_TILE_BOUNDS.minTZ * TILE_SIZE,
  maxZ: FARM_TILE_BOUNDS.maxTZ * TILE_SIZE,
} as const;

export const FARM_LAYOUT = {
  workerStart: pointAtTile(WORKER_START_TILE),
  coops: COOP_RECTS.map((_rect, index) => ({
    id: `coop-${index + 1}`,
    ...coopYardCenter(index),
  })),
  kitchen: tileRectCenterWorld(TILE_PLACEMENTS.barn),
  market: tileRectCenterWorld(TILE_PLACEMENTS.stand),
  pond: {
    ...tileRectCenterWorld(TILE_PLACEMENTS.pond),
    width: POND_RECT.maxX - POND_RECT.minX,
    depth: POND_RECT.maxZ - POND_RECT.minZ,
    minX: POND_RECT.minX,
    maxX: POND_RECT.maxX,
    minZ: POND_RECT.minZ,
    maxZ: POND_RECT.maxZ,
  },
  gate: {
    x:
      (TILE_PLACEMENTS.truckLane.tx + TILE_PLACEMENTS.truckLane.tw / 2) *
      TILE_SIZE,
    z: FARM_TILE_BOUNDS.maxTZ * TILE_SIZE,
    width: GATE_GAP_TILES.halfWidth * 2,
  },
  wheatField: {
    minZ: tileRectToWorld(TILE_PLACEMENTS.wheatField).minZ,
    maxZ: tileRectToWorld(TILE_PLACEMENTS.wheatField).maxZ,
    rect: TILE_PLACEMENTS.wheatField,
  },
  chickenArea: TILE_PLACEMENTS.chickenArea,
  coldCellar: TILE_PLACEMENTS.coldCellar,
  playerSpawn: pointAtTile(PLAYER_SPAWN_TILE),
  silo: tileRectCenterWorld(TILE_PLACEMENTS.silo),
  cattle: tileRectCenterWorld(TILE_PLACEMENTS.cattleArea),
  /** Legacy alias for the cattle area (dairy models keep their file names). */
  dairy: tileRectCenterWorld(TILE_PLACEMENTS.cattleArea),
  bakery: tileRectCenterWorld(TILE_PLACEMENTS.bakery),
  dataCenter: tileRectCenterWorld(TILE_PLACEMENTS.datacenter),
  trash: tileRectCenterWorld(TILE_PLACEMENTS.trash),
  well: pointAtTile(PAD_TILES['well-irrigation'] ?? { tx: -6, tz: -5 }),
  pier: {
    ...tileRectCenterWorld(TILE_PLACEMENTS.pier),
    width: TILE_PLACEMENTS.pier.tw,
    depth: TILE_PLACEMENTS.pier.td,
  },
  pondFeed: pointAtTile(POND_FEED_TILE),
} as const;

function colliderFromCenter(center: Vec2, local: ColliderBox): ColliderBox {
  return {
    minX: center.x + local.minX,
    maxX: center.x + local.maxX,
    minZ: center.z + local.minZ,
    maxZ: center.z + local.maxZ,
  };
}

/** Exact collision boxes for every solid structure on the map. */
export const COOP_HOUSE_COLLIDER: ColliderBox = {
  ...COOP_HOUSE_RECT,
};
/** Barn base tier (`barn-l1.glb`, 3.97×3.74), inset from its 5×3 plot. */
export const BARN_COLLIDER: ColliderBox = colliderFromCenter(
  tileRectCenterWorld(TILE_PLACEMENTS.barn),
  { minX: -1.985, maxX: 1.985, minZ: -1.869, maxZ: 1.869 },
);
/** Silo base tier (`silo-l1.glb`, slightly offset mesh). */
export const SILO_COLLIDER: ColliderBox = colliderFromCenter(
  tileRectCenterWorld(TILE_PLACEMENTS.silo),
  { minX: -0.499, maxX: 0.526, minZ: -0.554, maxZ: 0.532 },
);
/** Bakery annex (`bakery.glb`, 1.72×1.545). */
export const BAKERY_COLLIDER: ColliderBox = colliderFromCenter(
  tileRectCenterWorld(TILE_PLACEMENTS.bakery),
  { minX: -0.86, maxX: 0.86, minZ: -0.773, maxZ: 0.772 },
);
/**
 * Dairy pasture: the full 5×4 fenced yard footprint. This is an area feature
 * (its fence runs the whole perimeter with one player gate), so the collider
 * intentionally covers the tile footprint rather than the inner meshes.
 */
export const DAIRY_COLLIDER: ColliderBox = tileRectWorld(
  TILE_PLACEMENTS.cattleArea,
);
/** Cattle-area yard bounds (same rectangle as the legacy dairy collider). */
export const CATTLE_COLLIDER: ColliderBox = DAIRY_COLLIDER;
/**
 * Pond water basin: the full 8×6 footprint. The rendered water is an ellipse
 * inscribed in this box, so the corners are conservatively blocked (a little
 * shore rather than letting the player stand in water).
 */
export const POND_COLLIDER: ColliderBox = tileRectWorld(TILE_PLACEMENTS.pond);
/** Sales stand (`stand.glb`, 2.726×1.46). */
export const STAND_COLLIDER: ColliderBox = colliderFromCenter(
  tileRectCenterWorld(TILE_PLACEMENTS.stand),
  { minX: -1.363, maxX: 1.363, minZ: -0.73, maxZ: 0.73 },
);
/** Trash bin (`trash.glb`, 0.837×0.88). */
export const TRASH_COLLIDER: ColliderBox = colliderFromCenter(
  tileRectCenterWorld(TILE_PLACEMENTS.trash),
  { minX: -0.418, maxX: 0.418, minZ: -0.44, maxZ: 0.44 },
);
/** Data-center lot (`datacenter-l*.glb`, 5.14×5.14), inset from its 5×5 plot. */
export const DATA_CENTER_COLLIDER: ColliderBox = colliderFromCenter(
  tileRectCenterWorld(TILE_PLACEMENTS.datacenter),
  { minX: -2.57, maxX: 2.57, minZ: -2.57, maxZ: 2.57 },
);
/** Parked pickup truck footprint (2×3 tiles). */
export const TRUCK_PARKED_COLLIDER: ColliderBox = tileRectWorld(
  TILE_PLACEMENTS.truckParked,
);
/** Moving pickup truck box size (2×3 world units). */
export const TRUCK_BOX_WIDTH = 2;
export const TRUCK_BOX_DEPTH = 3;

export const COOP_WORLD_BOUNDS: readonly WorldRect[] = COOP_WORLD_RECTS;
export const BARN_WORLD_BOUNDS: WorldRect = BARN_COLLIDER;
export const BAKERY_WORLD_BOUNDS: WorldRect = BAKERY_COLLIDER;
export const DAIRY_WORLD_BOUNDS: WorldRect = DAIRY_COLLIDER;
export const POND_WORLD_BOUNDS: WorldRect = POND_COLLIDER;
export const STAND_WORLD_BOUNDS: WorldRect = STAND_COLLIDER;
export const TRUCK_PARKED_WORLD_BOUNDS: WorldRect = TRUCK_PARKED_COLLIDER;

export const QUEUE_SLOTS: readonly Vec2[] = Array.from(
  { length: EGG_TOWER_CONFIG.customers.queueSlots },
  (_, index) => ({
    x: FARM_LAYOUT.market.x - index * TILE_SIZE,
    z: tileCenterZ(FARM_TILE_BOUNDS.maxTZ),
  }),
);

// The single sales stand serves the queue; the old queue drop-off was merged
// into it, so the stand sits right behind the front customer.
export const QUEUE_STAND: Vec2 = {
  x: FARM_LAYOUT.market.x,
  z: FARM_LAYOUT.market.z,
};
export const CUSTOMER_SPAWN: Vec2 = {
  x: FARM_BOUNDS.minX - 2,
  z: tileCenterZ(FARM_TILE_BOUNDS.maxTZ),
};
export const CUSTOMER_EXIT: Vec2 = {
  x: FARM_BOUNDS.maxX + 2,
  z: tileCenterZ(FARM_TILE_BOUNDS.maxTZ),
};

/**
 * Customer entry/exit points for an island seed: just past the pavement's
 * outer edge on each side (farm width + road-row apron).
 */
export function getCustomerTravelPoints(
  islandSeed: number = DEFAULT_ISLAND_SEED,
): { spawn: Vec2; exit: Vec2 } {
  const span = getCustomerTravelSpan(generateIslandLayout(islandSeed));
  return {
    spawn: { x: span.spawnX, z: span.z },
    exit: { x: span.exitX, z: span.z },
  };
}
export const QUEUE_FRONT_FACING = Math.PI;

export function getQueueSlot(index: number): Vec2 {
  const safeIndex = Math.min(Math.max(index, 0), QUEUE_SLOTS.length - 1);
  return QUEUE_SLOTS[safeIndex] ?? QUEUE_SLOTS[0] ?? { x: 0, z: 6.5 };
}

export const INTERACTION_RADIUS = simulationConfig.interactionRadius;

/**
 * Map cell ids that differ from the runtime station id. L01 keys `PAD_TILES`
 * by authored map cell id; runtime keeps the station ids used by state.
 */
export const PAD_TILE_STATION_ALIASES: Record<string, string> = {
  'automation-feeder': 'feeder',
  'automation-cat': 'cat',
  'tool-scythe': 'scythe',
  scythe: 'tool-scythe',
  'upgrade-kitchen': 'upgrade-kitchen',
  'upgrade-coldCellar': 'upgrade-coldCellar',
  'upgrade-silo': 'upgrade-silo',
  'upgrade-harvester': 'upgrade-harvester',
  'upgrade-trash': 'upgrade-trash',
  'barn-upgrade': 'upgrade-kitchen',
  'cellar-capacity': 'upgrade-coldCellar',
  'silo-capacity': 'upgrade-silo',
  'silo-harvester': 'upgrade-harvester',
  'trash-upgrade': 'upgrade-trash',
};

/** Exact tile center of a purchase pad station, or null if unknown. */
export function getPadTile(stationId: string): TilePoint | null {
  const direct = PAD_TILES[stationId];
  if (direct) {
    return direct;
  }
  const alias = PAD_TILE_STATION_ALIASES[stationId];
  return alias ? (PAD_TILES[alias] ?? null) : null;
}

export const STATION_POINTS = {
  kitchen: pointAtTile(KITCHEN_POINT_TILE),
  stand: pointAtTile(STAND_POINT_TILE),
} as const;

export function getTrashPoint(): Vec2 {
  return pointAtTile(TRASH_POINT_TILE);
}

export function getCoopFrontPoint(coop: { x: number; z: number }): Vec2 {
  if (
    coop.x === FARM_LAYOUT.coops[0]?.x &&
    coop.z === FARM_LAYOUT.coops[0]?.z
  ) {
    return pointAtTile(COOP_FRONT_POINT_TILE);
  }
  return { x: coop.x, z: coop.z + COOP_PLOT_HALF_DEPTH + 0.5 };
}

export function getBarnSiloPoint(): Vec2 {
  return pointAtTile(BARN_SILO_POINT_TILE);
}

export function getDairyGatePoint(): Vec2 {
  return pointAtTile(DAIRY_GATE_TILE);
}

export function getWheatFieldActionPoint(): Vec2 {
  return pointAtTile(WHEAT_FIELD_ACTION_TILE);
}

export function getBarnPoint(): Vec2 {
  return pointAtTile(BARN_POINT_TILE);
}
