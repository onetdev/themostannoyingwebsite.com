import { mulberry32 } from '@maw/utils/random';
import { renderConfig, trafficConfig } from '#/config';
import { getTruckManeuverRoute } from '#/game/layout/truck-maneuver';
import { nextRandomValue } from '#/game/rng';
import type { GameState } from '#/game/types';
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
 * overlap or deadlock each other.
 */
export function updateTraffic(state: GameState, dt: number): void {
  const cars = state.traffic.cars;
  const span = getTrafficRoadSpan(state.islandSeed);
  const active = cars.map((car) => car.delay <= 0);
  const maneuverRoute = getTruckManeuverRoute(state.islandSeed);
  const westBlocker = getTruckLaneBlocker(state.truck, -1, maneuverRoute);
  const eastBlocker = getTruckLaneBlocker(state.truck, 1, maneuverRoute);
  const random = () => nextRandomValue(state);

  cars.forEach((car, index) => {
    if (!active[index]) {
      car.delay -= dt;
      if (car.delay > 0) {
        return;
      }
      if (
        !isCarEntryClear(cars, active, index) ||
        isCarEntryBlockedByTruck(state.truck, car)
      ) {
        car.delay = trafficConfig.minDelay * 0.3;
        return;
      }
      active[index] = true;
      car.delay = 0;
    }

    const blocker = car.direction < 0 ? westBlocker : eastBlocker;
    const effectiveSpeed = resolveCarSpeed(cars, active, index, blocker);
    const nextX = advanceCarX({
      x: car.x,
      direction: car.direction,
      speed: effectiveSpeed,
      dt,
    });
    // `state` is committed by the synchronous simulation tick, so truck collision
    // checks in the next tick see this exact position, never a renderer copy.
    car.x = nextX;
    const inset = renderConfig.traffic.edgeInset;
    const crossedEitherRoadEnd =
      car.x >= span.maxX - inset || car.x <= span.minX + inset;
    if (isCarAtExit(car, span) || crossedEitherRoadEnd) {
      // Any car past a road end (own exit, or pushed clear of the truck) is
      // recycled rather than left parked against the island edge.
      cars[index] = rerollCarState(random, span);
      active[index] = false;
    }
  });
}
