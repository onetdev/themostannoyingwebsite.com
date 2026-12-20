import {
  CUSTOMER_EXIT,
  CUSTOMER_SPAWN,
  FARM_BOUNDS,
  getQueueSlot,
  QUEUE_SLOTS,
} from '../game';

/**
 * South customer area built from 1×1 tiles: two pavement rows between the
 * fence and the road, then the two-lane road. Values are world coordinates
 * derived from the tile rows so every seam lies on a tile edge.
 */
export const PAVEMENT_ROWS = 2;
export const ROAD_ROWS = 2;

export const SIDEWALK_FENCE_Z = FARM_BOUNDS.maxZ;

/** Paved customer area between the fence and the road (two tile rows wide). */
export const CUSTOMER_PAVEMENT = {
  startZ: SIDEWALK_FENCE_Z,
  endZ: SIDEWALK_FENCE_Z + PAVEMENT_ROWS,
} as const;

/** Paved road south of the customer pavement, shared by road and traffic. */
export const CUSTOMER_ROAD = {
  z: CUSTOMER_PAVEMENT.endZ + ROAD_ROWS / 2,
  depth: ROAD_ROWS,
  laneOffset: ROAD_ROWS / 4,
  clearance: 1.35,
  carSpawnX: 22.5,
} as const;

/** True when a tree at this z would stand on or overhang the paved area. */
export function isOnCustomerRoadCorridor(z: number): boolean {
  return (
    z >= CUSTOMER_PAVEMENT.startZ - 0.5 &&
    z <= CUSTOMER_ROAD.z + CUSTOMER_ROAD.depth / 2 + CUSTOMER_ROAD.clearance
  );
}

export const QUEUE_TILE_XS: readonly number[] = Array.from(
  { length: 30 },
  (_, index) => index - 15,
).map((tx) => tx + 0.5);

export { CUSTOMER_EXIT, CUSTOMER_SPAWN, getQueueSlot, QUEUE_SLOTS };
