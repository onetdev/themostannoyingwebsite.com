import { renderConfig, trafficConfig, truckConfig } from '#/config';
import { getCustomerTravelPoints } from '#/game/layout/positions';
import { getTruckManeuverRoute } from '#/game/layout/truck-maneuver';
import type {
  CarState,
  CustomerState,
  PickupTruckState,
  RoadSpan,
} from '#/game/types';

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Eased model scale for a 0..1 entry/exit progress. */
export function getEnterScale(progress: number): number {
  const t = clamp01(progress);
  return t * t * (3 - 2 * t);
}

/**
 * Stateless customer entry/exit progress (0..1): grows in over the first
 * stretch from the pavement spawn point and (for leaving customers) shrinks
 * out over the last stretch to the pavement exit so removal at the exit is
 * invisible. Pure position/phase math means pool index shifts never restart
 * an active customer's transition.
 */
export function getCustomerEnterProgress(
  customer: Pick<CustomerState, 'x' | 'z' | 'phase'>,
  islandSeed: number,
): number {
  const { spawn, exit } = getCustomerTravelPoints(islandSeed);
  const scaleDistance = renderConfig.customers.enterScaleDistance;
  const fadeIn = clamp01(
    Math.hypot(customer.x - spawn.x, customer.z - spawn.z) / scaleDistance,
  );
  if (customer.phase !== 'leaving') {
    return fadeIn;
  }
  const fadeOut = clamp01(
    Math.hypot(exit.x - customer.x, exit.z - customer.z) / scaleDistance,
  );
  return Math.min(fadeIn, fadeOut);
}

/**
 * Car entry/exit scale progress (0..1) near either road end, independent of
 * travel direction, so cars never appear/disappear abruptly even when they
 * leave at the far edge.
 */
export function getCarEdgeProgress(
  state: Pick<CarState, 'x'>,
  span: RoadSpan,
): number {
  const inset = trafficConfig.edgeInset;
  const fromLeft = state.x - (span.minX + inset);
  const fromRight = span.maxX - inset - state.x;
  return clamp01(
    Math.min(fromLeft, fromRight) / renderConfig.traffic.edgeScaleDistance,
  );
}

/**
 * Truck entry/exit scale progress (0..1) at the east road end: grows in while
 * approaching and shrinks out over the final exit stretch.
 */
export function getTruckManeuverEdgeProgress(
  truck: Pick<PickupTruckState, 'phase' | 'routeLeg' | 'routeDistance' | 'x'>,
  islandSeed: number,
): number {
  if (truck.phase === 'away') {
    return 0;
  }
  const route = getTruckManeuverRoute(islandSeed);
  const scaleDistance = truckConfig.edgeScaleDistance;
  if (truck.phase === 'arriving' && truck.routeLeg === 'approach') {
    return clamp01((route.approachStart.x - truck.x) / scaleDistance);
  }
  if (truck.phase === 'leaving' && truck.routeLeg === 'exit') {
    return clamp01(
      (route.exitPolyline.totalLength - truck.routeDistance) / scaleDistance,
    );
  }
  return 1;
}
