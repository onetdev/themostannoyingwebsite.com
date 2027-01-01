import { renderConfig, trafficConfig, worldConfig } from '#/config';
import { tileRectToWorld } from '#/game/layout/grid';
import {
  generateIslandLayout,
  getCustomerAreaRects,
} from '#/game/layout/island-layout';
import { PAVEMENT_ROWS, ROAD_ROWS } from '#/game/layout/spatial';
import { FARM_TILE_BOUNDS } from '#/game/layout/tile-map';
import {
  getTruckManeuverRoute,
  type TruckManeuverRoute,
} from '#/game/layout/truck-maneuver';
import type { CarState, PickupTruckState, RoadSpan } from '#/game/types';
import {
  type CorridorStopRegion,
  resolveCorridorQueue,
} from './corridor-queue';

/** Central reserve for the 2-lane vehicle road south of the customer pavement. */
const CUSTOMER_ROAD = {
  z: FARM_TILE_BOUNDS.maxTZ + PAVEMENT_ROWS + ROAD_ROWS / 2,
  depth: ROAD_ROWS,
  laneOffset: ROAD_ROWS / 4,
} as const;

/** World X span of the traffic road for an island seed. */
export function getTrafficRoadSpan(
  islandSeed: number = worldConfig.defaultIslandSeed,
): RoadSpan {
  const bounds = tileRectToWorld(
    getCustomerAreaRects(generateIslandLayout(islandSeed)).road,
  );
  return { minX: bounds.minX, maxX: bounds.maxX };
}

export type { CarState, RoadSpan } from '#/game/types';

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

/** Car centre X where a car is fully scaled out and rerolls at the exit. */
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
 * Entry/exit scale progress (0..1) near either road end, independent of travel
 * direction, so cars never appear/disappear abruptly even when they leave at
 * the far edge.
 */
export function getCarEdgeProgress(
  state: Pick<CarState, 'x'>,
  span: RoadSpan,
): number {
  const inset = renderConfig.traffic.edgeInset;
  const fromLeft = state.x - (span.minX + inset);
  const fromRight = span.maxX - inset - state.x;
  return clamp01(
    Math.min(fromLeft, fromRight) / renderConfig.traffic.edgeScaleDistance,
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
  /** Direction cars should back out along when this sweep catches up to them. */
  escapeDirection?: 1 | -1;
}

/** Translational direction of the truck on the road, not its cab heading. */
export function getTruckTravelDirection(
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
  if (truckBlocker?.escapeDirection !== undefined) {
    const escapeDirection = truckBlocker.escapeDirection;
    // If the truck's swept reverse/exit interval already contains this car,
    // stopping in place is unsafe: back out ahead of the truck's motion
    // until the interval is clear, then resume normal lane following.
    const clearance =
      trafficConfig.carLength / 2 + trafficConfig.truckBlockerMargin;
    const insideSweep =
      self.x >= truckBlocker.minX - clearance &&
      self.x <= truckBlocker.maxX + clearance;
    if (insideSweep) {
      // Signed for `advanceCarX`: car velocity is `direction * speed`.
      return escapeDirection * self.direction * trafficConfig.speed * 1.25;
    }
  }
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

/** Bumper-to-bumper centre spacing floor for cars following in one lane. */
export function getCarQueueMinGap(): number {
  const { carLength, followMinGap, followStopBuffer } = trafficConfig;
  return carLength + followMinGap + followStopBuffer;
}

/**
 * Converts a truck lane blocker into a closed corridor stop region for a lane:
 * a car centre must stay at least this far outside the blocker (half a car for
 * the bumper plus the follow stop band), so clamping matches the old eased
 * stop distance and the body never enters the truck's safety margin.
 */
export function getCarLaneStopRegion(blocker: LaneBlocker): CorridorStopRegion {
  const clearance =
    trafficConfig.carLength / 2 +
    trafficConfig.followMinGap +
    trafficConfig.followStopBuffer;
  return {
    from: blocker.minX - clearance,
    to: blocker.maxX + clearance,
    closed: true,
  };
}

export interface CarCorridorResolution {
  /** Resolved X keyed by car index (only active cars of this lane). */
  positions: Map<number, number>;
}

export interface ResolveCarCorridorOptions {
  cars: readonly CarState[];
  active: readonly boolean[];
  direction: 1 | -1;
  blocker: LaneBlocker | null;
  dt: number;
}

/**
 * Moves every active car of one lane direction along a shared corridor:
 * existing follow/escape rules produce each car's desired X, the truck blocker
 * becomes a closed stop region, and the corridor resolver keeps at least
 * `getCarQueueMinGap()` spacing. When a front car backs out of a truck sweep,
 * every car behind it is pushed back with it instead of stacking up.
 */
export function resolveCarCorridor({
  cars,
  active,
  direction,
  blocker,
  dt,
}: ResolveCarCorridorOptions): CarCorridorResolution {
  const carIndices: number[] = [];
  cars.forEach((car, index) => {
    if (active[index] === true && car.direction === direction) {
      carIndices.push(index);
    }
  });
  if (carIndices.length === 0) {
    return { positions: new Map() };
  }
  const actors = carIndices.map((index) => {
    const car = cars[index] as CarState;
    const speed = resolveCarSpeed(cars, active, index, blocker);
    return {
      position: car.x,
      desired: advanceCarX({
        x: car.x,
        direction: car.direction,
        speed,
        dt,
      }),
    };
  });
  const resolution = resolveCorridorQueue(actors, {
    direction,
    minGap: getCarQueueMinGap(),
    stopRegions: blocker ? [getCarLaneStopRegion(blocker)] : [],
  });
  const positions = new Map<number, number>();
  carIndices.forEach((carIndex, actorIndex) => {
    positions.set(carIndex, resolution.positions[actorIndex] ?? 0);
  });
  return { positions };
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
