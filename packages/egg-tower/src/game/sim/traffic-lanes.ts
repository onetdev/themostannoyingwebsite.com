import { trafficConfig, worldConfig } from '#/config';
import { tileRectToWorld } from '#/game/layout/grid';
import {
  generateIslandLayout,
  getCustomerAreaRects,
} from '#/game/layout/island-layout';
import { getRoadLaneZ } from '#/game/layout/spatial';
import type { CarState, RoadSpan } from '#/game/types';
import {
  type CorridorStopRegion,
  resolveCorridorQueue,
} from './corridor-queue';
import type { LaneBlocker } from './traffic-truck';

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
  return getRoadLaneZ(direction);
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

/** Car centre X where a car enters on land at the road's entry edge. */
function getCarEntryX(direction: 1 | -1, span: RoadSpan): number {
  const inset = trafficConfig.edgeInset;
  return direction > 0 ? span.minX + inset : span.maxX - inset;
}

/** Car centre X where a car is fully scaled out and rerolls at the exit. */
export function getCarExitX(direction: 1 | -1, span: RoadSpan): number {
  const inset = trafficConfig.edgeInset;
  return direction > 0 ? span.maxX - inset : span.minX + inset;
}

export function isCarAtExit(
  state: Pick<CarState, 'x' | 'direction'>,
  span: RoadSpan,
): boolean {
  const exitX = getCarExitX(state.direction, span);
  return state.direction > 0 ? state.x >= exitX : state.x <= exitX;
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
function getCarQueueMinGap(): number {
  const { carLength, followMinGap, followStopBuffer } = trafficConfig;
  return carLength + followMinGap + followStopBuffer;
}

/**
 * Converts a truck lane blocker into a closed corridor stop region for a lane:
 * a car centre must stay at least this far outside the blocker (half a car for
 * the bumper plus the follow stop band), so clamping matches the old eased
 * stop distance and the body never enters the truck's safety margin.
 */
function getCarLaneStopRegion(blocker: LaneBlocker): CorridorStopRegion {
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
  /** Car indices pushed or driven past either road end this tick. */
  exited: number[];
}

export interface ResolveCarCorridorOptions {
  cars: readonly CarState[];
  active: readonly boolean[];
  direction: 1 | -1;
  blocker: LaneBlocker | null;
  span: RoadSpan;
  dt: number;
}

/**
 * Moves every active car of one lane direction along a shared corridor:
 * existing follow/escape rules produce each car's desired X, the truck blocker
 * becomes a closed stop region, and the corridor resolver keeps at least
 * `carLength + followMinGap + followStopBuffer` spacing. When a front car backs
 * out of a truck sweep, every car behind it is pushed back with it instead of
 * stacking up. Cars crossing the inset road ends are reported in `exited`.
 */
export function resolveCarCorridor({
  cars,
  active,
  direction,
  blocker,
  span,
  dt,
}: ResolveCarCorridorOptions): CarCorridorResolution {
  const carIndices: number[] = [];
  cars.forEach((car, index) => {
    if (active[index] === true && car.direction === direction) {
      carIndices.push(index);
    }
  });
  if (carIndices.length === 0) {
    return { positions: new Map(), exited: [] };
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
    min: span.minX + trafficConfig.edgeInset,
    max: span.maxX - trafficConfig.edgeInset,
    stopRegions: blocker ? [getCarLaneStopRegion(blocker)] : [],
  });
  const positions = new Map<number, number>();
  carIndices.forEach((carIndex, actorIndex) => {
    positions.set(carIndex, resolution.positions[actorIndex] ?? 0);
  });
  const exited = resolution.exited.map(
    (actorIndex) => carIndices[actorIndex] as number,
  );
  return { positions, exited };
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
