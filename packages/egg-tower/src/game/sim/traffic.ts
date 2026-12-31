import { mulberry32 } from '@maw/utils/random';
import { renderConfig, trafficConfig } from '#/config';
import { isNight } from '#/game/clock';
import {
  getTruckManeuverRoute,
  type TruckManeuverRoute,
} from '#/game/layout/truck-maneuver';
import { nextRandomValue } from '#/game/rng';
import type { GameState, RoadSpan } from '#/game/types';
import {
  advanceCarX,
  getTrafficRoadSpan,
  getTruckLaneBlocker,
  isCarAtExit,
  isCarEntryBlockedByTruck,
  isCarEntryClear,
  rerollCarState,
  resolveCarSpeed,
} from './traffic-layout';

/** Creates the transient ambient car pool for an island seed. */
export function createTrafficState(
  islandSeed?: number,
  random?: () => number,
): GameState['traffic'] {
  const span = getTrafficRoadSpan(islandSeed);
  // Deterministic per seed unless a test supplies its own RNG: keeps the
  // initial pool reproducible for save/undo comparisons and tests.
  const next = random ?? mulberry32(((islandSeed ?? 0) ^ 0x9e3779b9) >>> 0);
  const { edgeInset, carPoolSize } = renderConfig.traffic;
  return {
    cars: Array.from({ length: carPoolSize }, (_, index) => {
      const state = rerollCarState(next, span);
      // Evenly spaced initial positions so the pool never starts overlapped.
      state.x =
        span.minX +
        edgeInset +
        ((index + 0.5) / carPoolSize) * (span.maxX - span.minX - edgeInset * 2);
      state.delay = index * 0.4 * next();
      return state;
    }),
  };
}

/**
 * Advances ambient cars in the same simulation world as the truck. Cars follow
 * same-lane leaders, yield to the truck's lane footprint, and activate arrivals
 * in index order against an explicit mask so simultaneous entries cannot
 * overlap or deadlock each other. At night at most `nightMaxCars` cars run.
 */
export function updateTraffic(state: GameState, dt: number): void {
  const cars = state.traffic.cars;
  const active = cars.map((car) => car.delay <= 0);
  const context: TrafficTick = {
    state,
    dt,
    span: getTrafficRoadSpan(state.islandSeed),
    active,
    maneuverRoute: getTruckManeuverRoute(state.islandSeed),
    night: isNight(state.timeOfDay, state.cheats.timeOverride),
    activeCount: active.filter(Boolean).length,
    random: () => nextRandomValue(state),
  };

  cars.forEach((_car, index) => {
    if (!active[index] && !tryActivateCar(context, index)) {
      return;
    }
    advanceCar(context, index);
  });
}

interface TrafficTick {
  state: GameState;
  dt: number;
  span: RoadSpan;
  active: boolean[];
  maneuverRoute: TruckManeuverRoute;
  night: boolean;
  activeCount: number;
  random: () => number;
}

/** Waits out a delayed car's timer and admits it when the entry slot is free. */
function tryActivateCar(context: TrafficTick, index: number): boolean {
  const { cars } = context.state.traffic;
  const car = cars[index];
  if (!car) {
    return false;
  }
  car.delay -= context.dt;
  if (car.delay > 0) {
    return false;
  }
  if (
    (context.night && context.activeCount >= trafficConfig.nightMaxCars) ||
    !isCarEntryClear(cars, context.active, index) ||
    isCarEntryBlockedByTruck(context.state.truck, car)
  ) {
    car.delay = trafficConfig.minDelay * 0.3;
    return false;
  }
  context.active[index] = true;
  context.activeCount += 1;
  car.delay = 0;
  return true;
}

/** Moves one active car along its lane and recycles it at either road end. */
function advanceCar(context: TrafficTick, index: number): void {
  const { cars } = context.state.traffic;
  const car = cars[index];
  if (!car) {
    return;
  }
  const blocker = getTruckLaneBlocker(
    context.state.truck,
    car.direction,
    context.maneuverRoute,
  );
  const effectiveSpeed = resolveCarSpeed(cars, context.active, index, blocker);
  const nextX = advanceCarX({
    x: car.x,
    direction: car.direction,
    speed: effectiveSpeed,
    dt: context.dt,
  });
  // `state` is committed by the synchronous simulation tick, so truck collision
  // checks in the next tick see this exact position, never a renderer copy.
  car.x = nextX;
  const inset = renderConfig.traffic.edgeInset;
  const crossedEitherRoadEnd =
    car.x >= context.span.maxX - inset || car.x <= context.span.minX + inset;
  if (isCarAtExit(car, context.span) || crossedEitherRoadEnd) {
    // Any car past a road end (own exit, or pushed clear of the truck) is
    // recycled rather than left parked against the island edge.
    cars[index] = rerollCarState(context.random, context.span);
    context.active[index] = false;
    context.activeCount -= 1;
  }
}
