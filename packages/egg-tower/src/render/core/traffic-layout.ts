import { renderConfig, trafficConfig } from '#/config';
import { PICKUP_TRUCK_ARRIVAL_POINT } from '#/game/progression';
import type { PickupTruckState } from '#/game/types';
import { CUSTOMER_ROAD } from './road-layout';

export interface CarState {
  x: number;
  direction: 1 | -1;
  speed: number;
  delay: number;
  colorIndex: number;
}

export interface RoadSpan {
  minX: number;
  maxX: number;
}

/** Lane z for a direction: +1 drives east on the south lane, -1 west. */
export function getCarLaneZ(direction: 1 | -1): number {
  return CUSTOMER_ROAD.z + direction * CUSTOMER_ROAD.laneOffset;
}

export interface AdvanceCarOptions {
  x: number;
  direction: 1 | -1;
  speed: number;
  dt: number;
}

/** Advances a car along its lane without wrapping (no teleporting). */
export function advanceCarX({
  x,
  direction,
  speed,
  dt,
}: AdvanceCarOptions): number {
  return x + direction * speed * dt;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Car centre X where a car enters on land at the road's entry edge. */
export function getCarEntryX(direction: 1 | -1, span: RoadSpan): number {
  const inset = renderConfig.traffic.edgeInset;
  return direction > 0 ? span.minX + inset : span.maxX - inset;
}

/** Car centre X where a car is fully transparent and rerolls at the exit. */
export function getCarExitX(direction: 1 | -1, span: RoadSpan): number {
  const inset = renderConfig.traffic.edgeInset;
  return direction > 0 ? span.maxX - inset : span.minX + inset;
}

export function isCarAtExit(
  state: Pick<CarState, 'x' | 'direction'>,
  span: RoadSpan,
): boolean {
  const exitX = getCarExitX(state.direction, span);
  return state.direction > 0 ? state.x >= exitX : state.x <= exitX;
}

/**
 * Fade-in alpha near the entry edge and fade-out alpha near the exit edge, so
 * cars never appear or disappear abruptly and never overhang the island.
 */
export function getCarOpacity(
  state: Pick<CarState, 'x' | 'direction'>,
  span: RoadSpan,
): number {
  const entryX = getCarEntryX(state.direction, span);
  const exitX = getCarExitX(state.direction, span);
  const travelled = (state.x - entryX) * state.direction;
  const remaining = (exitX - state.x) * state.direction;
  return clamp01(
    Math.min(travelled, remaining) / renderConfig.traffic.edgeFadeDistance,
  );
}

export function rerollCarState(
  random = Math.random,
  span: RoadSpan = { minX: -1, maxX: 1 },
): CarState {
  const nextDirection: 1 | -1 = random() < 0.5 ? 1 : -1;
  return {
    // Enter at the entry edge opposite the travel direction, on the road.
    x: getCarEntryX(nextDirection, span),
    direction: nextDirection,
    speed: trafficConfig.speed,
    delay:
      trafficConfig.minDelay +
      (trafficConfig.maxDelay - trafficConfig.minDelay) * random(),
    colorIndex:
      Math.floor(random() * trafficConfig.carColorCount) %
      trafficConfig.carColorCount,
  };
}

/** Truck visual body half-extents (length axis along its forward vector). */
const TRUCK_HALF_W = 0.63;
const TRUCK_HALF_L = 1.25;

export interface LaneBlocker {
  minX: number;
  maxX: number;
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
  gateCenterX: number = PICKUP_TRUCK_ARRIVAL_POINT.x,
): LaneBlocker | null {
  if (truck.phase === 'away') {
    return null;
  }
  const { hx, hz } = truckHalfExtents(truck.facing);
  const onRoad = truck.phase === 'arriving' || truck.phase === 'leaving';
  const nearGate =
    onRoad &&
    Math.abs(truck.x - gateCenterX) <= trafficConfig.gateManeuverRadius;
  const crossing =
    nearGate || (truck.phase === 'arriving' && truck.routeLeg === 'reverse');
  if (!crossing) {
    const laneZ = getCarLaneZ(laneDirection);
    const carHalf = trafficConfig.carWidth / 2;
    // Lane is only blocked when the truck body meaningfully overlaps its band.
    const overlap =
      Math.min(truck.z + hz, laneZ + carHalf) -
      Math.max(truck.z - hz, laneZ - carHalf);
    if (overlap <= carHalf * 0.2) {
      return null;
    }
  }
  const margin = trafficConfig.truckBlockerMargin;
  return { minX: truck.x - hx - margin, maxX: truck.x + hx + margin };
}

/** Bumper-to-bumper gap from a leader's centre (or interval) to a follower. */
function gapToRearEdge(
  rearEdgeX: number,
  followerX: number,
  direction: 1 | -1,
): number {
  const carHalf = trafficConfig.carLength / 2;
  // Distance from follower's front bumper to the leader's rear edge.
  return (rearEdgeX - followerX) * direction - carHalf;
}

/** Car bumper-to-bumper gap behind a leader car's centre position. */
export function getCarGap(
  leaderX: number,
  followerX: number,
  direction: 1 | -1,
): number {
  const centreGap = (leaderX - followerX) * direction;
  return centreGap - trafficConfig.carLength;
}

/**
 * Free-flow speed when the leader is far, linearly eased down to a full stop
 * at `followMinGap` so cars never overlap or pass through one another.
 */
export function getFollowSpeed(gap: number): number {
  const { followMinGap, followStopBuffer, followComfortGap, speed } =
    trafficConfig;
  if (gap <= followMinGap + followStopBuffer) {
    return 0;
  }
  if (gap >= followComfortGap) {
    return speed;
  }
  const t = (gap - followMinGap) / (followComfortGap - followMinGap);
  return speed * t;
}

/**
 * Effective speed for the car at `selfIndex` given all pool cars, the `active`
 * spawn mask and any truck obstacle on its lane: slows/stops behind the nearest
 * active same-direction leader. Inactive cars and opposite lanes are ignored.
 */
export function resolveCarSpeed(
  cars: readonly Pick<CarState, 'x' | 'direction'>[],
  active: readonly boolean[],
  selfIndex: number,
  truckBlocker: LaneBlocker | null = null,
): number {
  const self = cars[selfIndex];
  if (!self || active[selfIndex] !== true) {
    return 0;
  }
  let nearestGap = Number.POSITIVE_INFINITY;
  cars.forEach((other, index) => {
    if (index === selfIndex || active[index] !== true) {
      return;
    }
    if (other.direction !== self.direction) {
      return;
    }
    const along = (other.x - self.x) * self.direction;
    if (along <= 0.01) {
      return;
    }
    nearestGap = Math.min(
      nearestGap,
      getCarGap(other.x, self.x, self.direction),
    );
  });
  if (truckBlocker) {
    // Ignore blockers the car has already passed or is inside of.
    const rearEdge = self.direction > 0 ? truckBlocker.minX : truckBlocker.maxX;
    const gap = gapToRearEdge(rearEdge, self.x, self.direction);
    const isApproaching = (rearEdge - self.x) * self.direction > 0.01;
    if (isApproaching) {
      nearestGap = Math.min(nearestGap, gap);
    }
  }
  return getFollowSpeed(nearestGap);
}

/**
 * True when a car can activate at `selfIndex` without spawning on top of an
 * already-active same-lane car. Callers must evaluate candidates in index
 * order (updating `active` as each activates) so two simultaneous arrivals
 * never defer to each other in a deadlock.
 */
export function isCarEntryClear(
  cars: readonly Pick<CarState, 'x' | 'direction'>[],
  active: readonly boolean[],
  selfIndex: number,
): boolean {
  const self = cars[selfIndex];
  if (!self) {
    return false;
  }
  const { carLength, followComfortGap } = trafficConfig;
  return cars.every((other, index) => {
    if (index === selfIndex || active[index] !== true) {
      return true;
    }
    if (other.direction !== self.direction) {
      return true;
    }
    return Math.abs(other.x - self.x) >= carLength + followComfortGap;
  });
}
