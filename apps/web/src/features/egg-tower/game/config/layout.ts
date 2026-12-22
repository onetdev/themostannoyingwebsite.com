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

export interface WorldRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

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
const BARN_RECT = tileRectWorld(TILE_PLACEMENTS.barn);
const SILO_RECT = tileRectWorld(TILE_PLACEMENTS.silo);
const BAKERY_RECT = tileRectWorld(TILE_PLACEMENTS.bakery);
const DAIRY_RECT = tileRectWorld(TILE_PLACEMENTS.dairy);
const POND_RECT = tileRectWorld(TILE_PLACEMENTS.pond);
const STAND_RECT = tileRectWorld(TILE_PLACEMENTS.stand);
const TRASH_RECT = tileRectWorld(TILE_PLACEMENTS.trash);
const DATA_CENTER_RECT = tileRectWorld(TILE_PLACEMENTS.datacenter);
const TRUCK_PARKED_RECT = tileRectWorld(TILE_PLACEMENTS.truckParked);
const TRUCK_LANE_RECT = tileRectWorld(TILE_PLACEMENTS.truckLane);

/** World-space center of a coop's 4×4 yard (the yard is symmetric around it). */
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
 * Open front strip of each coop's 4×4 fenced yard where chickens wander.
 * Local coordinates are relative to the yard center; the coop house occupies
 * the back of the yard as in the fenced model.
 */
export const COOP_YARD_ROAM = {
  minX: -1.6,
  maxX: 1.6,
  minZ: 0.3,
  maxZ: 1.75,
} as const;
// The fenced coop yard is exactly 4×4 tiles centered on the coop position.
export const COOP_YARD_X = 2;
export const COOP_YARD_Z = 2;

// Standing on a purchase pad (plot outline or station pad) moves wallet money
// into that purchase's bank at this dollar-per-second rate.
export const COOP_PLOT_HALF_WIDTH = 2;
export const COOP_PLOT_HALF_DEPTH = 2;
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

export const COOP_WORLD_BOUNDS: readonly WorldRect[] = COOP_WORLD_RECTS;
export const BARN_WORLD_BOUNDS: WorldRect = BARN_RECT;
export const SILO_WORLD_BOUNDS: WorldRect = SILO_RECT;
export const BAKERY_WORLD_BOUNDS: WorldRect = BAKERY_RECT;
export const DAIRY_WORLD_BOUNDS: WorldRect = DAIRY_RECT;
export const POND_WORLD_BOUNDS: WorldRect = POND_RECT;
export const STAND_WORLD_BOUNDS: WorldRect = STAND_RECT;
export const TRASH_WORLD_BOUNDS: WorldRect = TRASH_RECT;
export const DATA_CENTER_WORLD_BOUNDS: WorldRect = DATA_CENTER_RECT;
export const TRUCK_PARKED_WORLD_BOUNDS: WorldRect = TRUCK_PARKED_RECT;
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
  return { x: coop.x, z: rect.maxZ + 0.5 };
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
