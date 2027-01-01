import { worldConfig } from '#/config';
import {
  CUSTOMER_AREA_TILE_ROWS,
  FARM_TILE_BOUNDS,
  generateIslandLayout,
  getCustomerAreaRects,
  type IslandLayout,
  ROAD_CENTER_Z,
  ROAD_LANE_OFFSET,
} from '#/game';
import { tileRectToWorld } from '#/game/layout/grid';

/**
 * South customer area: the paved customer row between the fence and the road,
 * then the 2+2-lane vehicle road. Every value derives from the shared map tile
 * descriptors and the seed-driven island layout so rendering and the exported
 * map cannot drift apart.
 */
export const PAVEMENT_ROWS = CUSTOMER_AREA_TILE_ROWS.pavement;
export const ROAD_ROWS = CUSTOMER_AREA_TILE_ROWS.road;

export const SIDEWALK_FENCE_Z = FARM_TILE_BOUNDS.maxTZ;

/** Paved customer area between the fence and the road (one tile row wide). */
export const CUSTOMER_PAVEMENT = {
  startZ: FARM_TILE_BOUNDS.maxTZ,
  endZ: FARM_TILE_BOUNDS.maxTZ + PAVEMENT_ROWS,
} as const;

/** Paved road south of the customer pavement, shared by road and traffic. */
export const CUSTOMER_ROAD = {
  z: ROAD_CENTER_Z,
  depth: ROAD_ROWS,
  laneOffset: ROAD_LANE_OFFSET,
  clearance: 1.35,
} as const;

export interface CustomerPavementSpan {
  minX: number;
  maxX: number;
}

/** World X extents of the pavement rows for a seed or layout. */
export function getCustomerPavementSpan(
  seed: number | IslandLayout = worldConfig.defaultIslandSeed,
): CustomerPavementSpan {
  const layout = typeof seed === 'number' ? generateIslandLayout(seed) : seed;
  const bounds = tileRectToWorld(getCustomerAreaRects(layout).pavementWest);
  const east = tileRectToWorld(getCustomerAreaRects(layout).pavementEast);
  return { minX: bounds.minX, maxX: east.maxX };
}
