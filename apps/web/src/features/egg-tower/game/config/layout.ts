import {
  TILE_SIZE,
  type TilePoint,
  type TileRect,
  tileCenter,
  tileCenterZ,
  tileRectCenter,
  tileRectToWorld,
} from '../layout/grid';
import {
  BARN_POINT_TILE,
  BARN_SILO_POINT_TILE,
  COOP_TILE_RECTS,
  CORN_CLUMP_TILE_ROWS,
  DAIRY_GATE_TILE,
  FARM_TILE_BOUNDS,
  GATE_GAP_TILES,
  KITCHEN_POINT_TILE,
  PAD_TILES,
  STAND_POINT_TILE,
  TILE_PLACEMENTS,
  TRASH_POINT_TILE,
  WHEAT_FIELD_ACTION_TILE,
  WORKER_START_TILE,
} from '../layout/tile-map';
import type { Vec2 } from '../types';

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
const TRUCK_LANE_RECT = tileRectWorld(TILE_PLACEMENTS.truckLane);

/** World-space center of the single coop's 7×6 yard. */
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
 * yard center; the hen house, crate and trough sit toward the back of the yard.
 */
export const COOP_YARD_ROAM = {
  minX: -3.2,
  maxX: 3.2,
  minZ: -2.6,
  maxZ: 2.7,
} as const;
// The fenced coop yard is exactly 7×6 tiles centered on the coop position.
export const COOP_YARD_X = 3.5;
export const COOP_YARD_Z = 3;

// Standing on a purchase pad (plot outline or station pad) moves wallet money
// into that purchase's bank at this dollar-per-second rate.
export const COOP_PLOT_HALF_WIDTH = 3.5;
export const COOP_PLOT_HALF_DEPTH = 3;

/**
 * Exact hen-house footprint local to the coop center (house + egg crate from
 * `coop-l1..l3.glb`), so the worker cannot clip through the raised house
 * while the fenced free-walk yard stays walkable around it.
 */
export const COOP_HOUSE_LOCAL_BOX: ColliderBox = {
  minX: -1.21,
  maxX: 1.32,
  minZ: -1.06,
  maxZ: 1.76,
};
export const PURCHASE_BANK_BASE_RATE = 12;
export const PURCHASE_BANK_RATE_PER_WORKER_LEVEL = 3;
export const PURCHASE_DWELL_SECONDS = 0.666;
// Standing on an active pad ramps the top-up rate over time; the ramp now
// reaches its cap much sooner so upgrades feel snappier.
export const PURCHASE_BANK_RAMP_PER_SECOND = 0.25;
export const PURCHASE_BANK_RAMP_MAX_MULTIPLIER = 2.5;
// Any purchase with enough wallet cash completes within this many seconds of
// standing on its pad (including the dwell delay).
export const PURCHASE_MAX_COMPLETE_SECONDS = 3;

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
    minZ: tileCenterZ(CORN_CLUMP_TILE_ROWS[0] ?? -12) - TILE_SIZE * 16,
    maxZ:
      tileCenterZ(
        CORN_CLUMP_TILE_ROWS[CORN_CLUMP_TILE_ROWS.length - 1] ?? -11,
      ) + 0.5,
  },
  silo: tileRectCenterWorld(TILE_PLACEMENTS.silo),
  dairy: tileRectCenterWorld(TILE_PLACEMENTS.dairy),
  bakery: tileRectCenterWorld(TILE_PLACEMENTS.bakery),
  dataCenter: tileRectCenterWorld(TILE_PLACEMENTS.datacenter),
  trash: tileRectCenterWorld(TILE_PLACEMENTS.trash),
} as const;

function colliderFromCenter(center: Vec2, local: ColliderBox): ColliderBox {
  return {
    minX: center.x + local.minX,
    maxX: center.x + local.maxX,
    minZ: center.z + local.minZ,
    maxZ: center.z + local.maxZ,
  };
}

const COOP_HOUSE_CENTER = coopYardCenter(0);

/** Exact mesh-aligned collision boxes for every solid structure on the map. */
export const COOP_HOUSE_COLLIDER: ColliderBox = colliderFromCenter(
  COOP_HOUSE_CENTER,
  COOP_HOUSE_LOCAL_BOX,
);
/** Barn base tier (`barn-l1.glb`, 3.97×3.74). */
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
/** Dairy pasture fence (`dairy-l1..l3.glb`, 3.9×2.88). */
export const DAIRY_COLLIDER: ColliderBox = colliderFromCenter(
  tileRectCenterWorld(TILE_PLACEMENTS.dairy),
  { minX: -1.95, maxX: 1.95, minZ: -1.44, maxZ: 1.44 },
);
/** Pond water basin (5×3, matching the rendered water surface). */
export const POND_COLLIDER: ColliderBox = colliderFromCenter(
  tileRectCenterWorld(TILE_PLACEMENTS.pond),
  { minX: -2.5, maxX: 2.5, minZ: -1.5, maxZ: 1.5 },
);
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
/** Data-center lot (`tower-l1..l5.glb`, 5.14×5.14). */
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
export const SILO_WORLD_BOUNDS: WorldRect = SILO_COLLIDER;
export const BAKERY_WORLD_BOUNDS: WorldRect = BAKERY_COLLIDER;
export const DAIRY_WORLD_BOUNDS: WorldRect = DAIRY_COLLIDER;
export const POND_WORLD_BOUNDS: WorldRect = POND_COLLIDER;
export const STAND_WORLD_BOUNDS: WorldRect = STAND_COLLIDER;
export const TRASH_WORLD_BOUNDS: WorldRect = TRASH_COLLIDER;
export const DATA_CENTER_WORLD_BOUNDS: WorldRect = DATA_CENTER_COLLIDER;
export const TRUCK_PARKED_WORLD_BOUNDS: WorldRect = TRUCK_PARKED_COLLIDER;
export const TRUCK_LANE_WORLD_BOUNDS: WorldRect = TRUCK_LANE_RECT;

export const QUEUE_SLOTS: readonly Vec2[] = Array.from(
  { length: 7 },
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
export const QUEUE_FRONT_FACING = Math.PI;

export function getQueueSlot(index: number): Vec2 {
  const safeIndex = Math.min(Math.max(index, 0), QUEUE_SLOTS.length - 1);
  return QUEUE_SLOTS[safeIndex] ?? QUEUE_SLOTS[0] ?? { x: 0, z: 6.5 };
}

export const INTERACTION_RADIUS = {
  coop: 1.9,
  kitchen: 2.8,
  market: 2.2,
} as const;

/** Exact tile center of a purchase pad station, or null if unknown. */
export function getPadTile(stationId: string): TilePoint | null {
  return PAD_TILES[stationId] ?? null;
}

export const STATION_POINTS = {
  kitchen: pointAtTile(KITCHEN_POINT_TILE),
  stand: pointAtTile(STAND_POINT_TILE),
} as const;

export function getTrashPoint(): Vec2 {
  return pointAtTile(TRASH_POINT_TILE);
}

export function getCoopFrontPoint(coop: { x: number; z: number }): Vec2 {
  const rect = COOP_WORLD_BOUNDS.find(
    (candidate) =>
      coop.x >= candidate.minX &&
      coop.x <= candidate.maxX &&
      coop.z >= candidate.minZ &&
      coop.z <= candidate.maxZ,
  );
  if (!rect) {
    return { x: coop.x, z: coop.z + COOP_PLOT_HALF_DEPTH + 0.5 };
  }
  // Front center of the coop pad row on the yard's south edge.
  return { x: (rect.minX + rect.maxX) / 2, z: rect.maxZ + 0.5 };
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
