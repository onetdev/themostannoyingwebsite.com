import { mulberry32 } from '@maw/utils/random';
import { renderConfig, trafficConfig } from '#/config';
import { isNight } from '#/game/clock';
import {
  getTruckManeuverRoute,
  type TruckManeuverRoute,
} from '#/game/layout/truck-maneuver';
import { nextRandomValue } from '#/game/rng';
import type { CarState, GameState, RoadSpan } from '#/game/types';
import {
  getTrafficRoadSpan,
  getTruckLaneBlocker,
  isCarAtExit,
  isCarEntryBlockedByTruck,
  isCarEntryClear,
  rerollCarState,
  resolveCarCorridor,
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
    if (!active[index]) {
      tryActivateCar(context, index);
    }
  });
  advanceLane(context, -1);
  advanceLane(context, 1);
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

/**
 * Advances all active cars of one lane direction through the shared corridor
 * resolver, then recycles every car that reached or was pushed past either
 * road end. `state` is committed by the synchronous simulation tick, so truck
 * collision checks in the next tick see these exact positions.
 */
function advanceLane(context: TrafficTick, direction: 1 | -1): void {
  const { cars } = context.state.traffic;
  const blocker = getTruckLaneBlocker(
    context.state.truck,
    direction,
    context.maneuverRoute,
  );
  const { positions } = resolveCarCorridor({
    cars,
    active: context.active,
    direction,
    blocker,
    dt: context.dt,
  });
  positions.forEach((x, index) => {
    const car = cars[index];
    if (car) {
      car.x = x;
    }
  });
  positions.forEach((_x, index) => {
    const car = cars[index];
    if (car && shouldRecycleCar(context, car)) {
      cars[index] = rerollCarState(context.random, context.span);
      context.active[index] = false;
      context.activeCount -= 1;
    }
  });
}

/** True when a car reached its exit or was pushed past either road end. */
function shouldRecycleCar(context: TrafficTick, car: CarState): boolean {
  const inset = renderConfig.traffic.edgeInset;
  const crossedEitherRoadEnd =
    car.x >= context.span.maxX - inset || car.x <= context.span.minX + inset;
  return isCarAtExit(car, context.span) || crossedEitherRoadEnd;
}
