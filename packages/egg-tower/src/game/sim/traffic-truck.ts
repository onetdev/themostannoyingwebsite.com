import { trafficConfig, truckConfig } from '#/config';
import {
  getTruckManeuverRoute,
  type TruckManeuverRoute,
} from '#/game/layout/truck-maneuver';
import type { CarState, PickupTruckState } from '#/game/types';
import { getCarLaneZ } from './traffic-lanes';

/** Truck body half-extents along its rotated local axes. */
const TRUCK_HALF_W = truckConfig.bodyHalfWidth;
const TRUCK_HALF_L = truckConfig.bodyHalfLength;

export interface LaneBlocker {
  minX: number;
  maxX: number;
  /** Direction cars should back out along when this sweep catches up to them. */
  escapeDirection?: 1 | -1;
}

/** Translational direction of the truck on the road, not its cab heading. */
function getTruckTravelDirection(
  truck: Pick<PickupTruckState, 'phase' | 'routeLeg'>,
): 1 | -1 {
  if (truck.phase === 'leaving') {
    return 1;
  }
  if (truck.phase === 'arriving' && truck.routeLeg === 'reverse') {
    return 1;
  }
  if (truck.phase === 'arriving') {
    return -1;
  }
  return 1;
}

/** Rotated truck footprint half-extents along world X and Z. */
function truckHalfExtents(facing: number): { hx: number; hz: number } {
  const sin = Math.abs(Math.sin(facing));
  const cos = Math.abs(Math.cos(facing));
  return {
    hx: TRUCK_HALF_W * cos + TRUCK_HALF_L * sin,
    hz: TRUCK_HALF_W * sin + TRUCK_HALF_L * cos,
  };
}

/**
 * X interval occupied by the pickup truck on the given traffic lane's Z band
 * (`1` = eastbound south lane, `-1` = westbound north lane). Cars on that lane
 * treat it as a non-passable leader. Null when the truck is away or parked in
 * the yard. While reversing or maneuvering within `gateManeuverRadius` of the
 * gate, BOTH lanes are blocked (the truck swings across the road); outside
 * that radius only lanes whose Z band the truck body actually overlaps.
 */
export function getTruckLaneBlocker(
  truck: Pick<PickupTruckState, 'phase' | 'x' | 'z' | 'facing' | 'routeLeg'>,
  laneDirection: 1 | -1,
  route: TruckManeuverRoute = getTruckManeuverRoute(),
): LaneBlocker | null {
  if (truck.phase === 'away') {
    return null;
  }
  const margin = trafficConfig.truckBlockerMargin;
  if (truck.phase === 'arriving' && truck.routeLeg === 'reverse') {
    // Cars need to clear the whole reverse sweep, not merely its start point:
    // once the truck starts backing in, followers retreat ahead of its travel.
    return {
      minX: route.stopPoint.x - TRUCK_HALF_L - margin,
      maxX: route.arrivalPoint.x + TRUCK_HALF_L + margin,
      escapeDirection: getTruckTravelDirection(truck),
    };
  }
  if (truck.phase === 'arriving') {
    const nearGate =
      Math.abs(truck.x - route.arrivalPoint.x) <=
      trafficConfig.gateManeuverRadius;
    if (nearGate) {
      // Approach/overshoot corridor anchored at the final stop point so cars
      // in the opposite lane stop ahead of it and are never overtaken by the
      // advancing truck interval (which would otherwise squeeze and deadlock).
      const left = Math.min(truck.x, route.stopPoint.x);
      const right = Math.max(truck.x, route.stopPoint.x);
      return {
        minX: left - TRUCK_HALF_L - margin,
        maxX: right + TRUCK_HALF_L + margin,
        escapeDirection: getTruckTravelDirection(truck),
      };
    }
  }
  if (truck.phase === 'leaving') {
    // Likewise, a car caught in the left-turn exit path must clear eastward.
    return {
      minX: route.arrivalPoint.x - TRUCK_HALF_L - margin,
      maxX: route.exitPoint.x + TRUCK_HALF_L + margin,
      escapeDirection: getTruckTravelDirection(truck),
    };
  }

  const { hx, hz } = truckHalfExtents(truck.facing);
  const laneZ = getCarLaneZ(laneDirection);
  const carHalf = trafficConfig.carWidth / 2;
  // Lane is only blocked when the truck body meaningfully overlaps its band.
  const overlap =
    Math.min(truck.z + hz, laneZ + carHalf) -
    Math.max(truck.z - hz, laneZ - carHalf);
  if (overlap <= carHalf * 0.2) {
    return null;
  }
  return { minX: truck.x - hx - margin, maxX: truck.x + hx + margin };
}

/**
 * True when the truck pose intersects an active ambient car, using the same
 * rotated body footprint and safety margin as the lane blocker. Simulation
 * uses this before moving the truck into a new position, not after a collision.
 */
export function isTruckBlockedByTraffic(
  truck: Pick<PickupTruckState, 'x' | 'z' | 'facing'>,
  cars: readonly Pick<CarState, 'x' | 'direction' | 'delay'>[],
): boolean {
  const { hx, hz } = truckHalfExtents(truck.facing);
  const { carLength, carWidth, truckBlockerMargin } = trafficConfig;
  return cars.some((car) => {
    if (car.delay > 0) {
      return false;
    }
    const laneZ = getCarLaneZ(car.direction);
    return (
      Math.abs(car.x - truck.x) < hx + carLength / 2 + truckBlockerMargin &&
      Math.abs(laneZ - truck.z) < hz + carWidth / 2 + truckBlockerMargin
    );
  });
}

/** True while a car activating at `car` would overlap the on-road truck. */
export function isCarEntryBlockedByTruck(
  truck: Pick<PickupTruckState, 'phase' | 'x' | 'z' | 'facing'>,
  car: Pick<CarState, 'x' | 'direction'>,
): boolean {
  if (truck.phase !== 'arriving' && truck.phase !== 'leaving') {
    return false;
  }
  return isTruckBlockedByTraffic(truck, [{ ...car, delay: 0 }]);
}
