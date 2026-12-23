import {
  CUSTOMER_AREA_TILE_ROWS,
  CUSTOMER_PAVEMENT_TILE_RECT,
  CUSTOMER_ROAD_TILE_RECT,
  FARM_MAP_TILE_EXTENTS,
} from '../../game';
import { tileRectToWorld } from '../../game/layout/grid';

/**
 * South customer area: the paved customer row between the fence and the road,
 * then the two-lane vehicle road. Every value derives from the shared map tile
 * descriptors so rendering and the exported map cannot drift apart.
 */
export const PAVEMENT_ROWS = CUSTOMER_AREA_TILE_ROWS.pavement;
export const ROAD_ROWS = CUSTOMER_AREA_TILE_ROWS.road;

const PAVEMENT_BOUNDS = tileRectToWorld(CUSTOMER_PAVEMENT_TILE_RECT);
const ROAD_BOUNDS = tileRectToWorld(CUSTOMER_ROAD_TILE_RECT);

export const SIDEWALK_FENCE_Z = PAVEMENT_BOUNDS.minZ;

/** Paved customer area between the fence and the road (one tile row wide). */
export const CUSTOMER_PAVEMENT = {
  startZ: PAVEMENT_BOUNDS.minZ,
  endZ: PAVEMENT_BOUNDS.maxZ,
} as const;

/** Paved road south of the customer pavement, shared by road and traffic. */
export const CUSTOMER_ROAD = {
  z: (ROAD_BOUNDS.minZ + ROAD_BOUNDS.maxZ) / 2,
  depth: ROAD_BOUNDS.maxZ - ROAD_BOUNDS.minZ,
  laneOffset: (ROAD_BOUNDS.maxZ - ROAD_BOUNDS.minZ) / 4,
  clearance: 1.35,
  /** Cars wrap just past the decorated edge of the drawn map. */
  carSpawnX: FARM_MAP_TILE_EXTENTS.maxTX - 2,
} as const;

/** True when a tree at this z would stand on or overhang the paved area. */
export function isOnCustomerRoadCorridor(z: number): boolean {
  return (
    z >= CUSTOMER_PAVEMENT.startZ - 0.5 &&
    z <= CUSTOMER_ROAD.z + CUSTOMER_ROAD.depth / 2 + CUSTOMER_ROAD.clearance
  );
}
