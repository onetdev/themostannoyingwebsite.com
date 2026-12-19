export const SIDEWALK_FENCE_Z = 6.1;

/** Broad paved customer area between the fence and the road. */
export const CUSTOMER_PAVEMENT = {
  startZ: SIDEWALK_FENCE_Z,
  endZ: 8.35,
} as const;

/** Paved road south of the customer pavement, shared by road and traffic. */
export const CUSTOMER_ROAD = {
  z: 9.7,
  depth: 2.7,
  laneOffset: 0.68,
  clearance: 1.35,
  carSpawnX: 18.5,
} as const;

/** True when a tree at this z would stand on or overhang the paved area. */
export function isOnCustomerRoadCorridor(z: number): boolean {
  return (
    z >= CUSTOMER_PAVEMENT.startZ - 0.5 &&
    z <= CUSTOMER_ROAD.z + CUSTOMER_ROAD.depth / 2 + CUSTOMER_ROAD.clearance
  );
}
