import { clockConfig, renderConfig, trafficConfig } from '#/config';
import { getTruckManeuverRoute } from '#/game/layout/truck-maneuver';
import { createInitialState } from '#/game/sim/create-state';
import { updateTruck } from '#/game/sim/sim-truck';
import type { GameState } from '#/game/types';
import { updateTraffic } from './traffic';
import { getCarEdgeProgress, getCarLaneZ } from './traffic-layout';

function expectNoSameLaneOverlap(state: GameState): void {
  const { carLength } = trafficConfig;
  const cars = state.traffic.cars;
  for (let a = 0; a < cars.length; a += 1) {
    for (let b = a + 1; b < cars.length; b += 1) {
      const first = cars[a];
      const second = cars[b];
      if (!first || !second) continue;
      if (
        first.direction !== second.direction ||
        first.delay > 0 ||
        second.delay > 0
      ) {
        continue;
      }
      expect(Math.abs(first.x - second.x)).toBeGreaterThanOrEqual(
        carLength - 1e-6,
      );
    }
  }
}

/** Truck body vs car body overlap in world units (positive = gap). */
function truckCarGap(state: GameState, carIndex = 0): { x: number; z: number } {
  const truck = state.truck;
  const car = state.traffic.cars[carIndex];
  // A delayed car is not on the road yet (waiting for its entry slot).
  if (!car || car.delay > 0) {
    return { x: Number.POSITIVE_INFINITY, z: Number.POSITIVE_INFINITY };
  }
  const sin = Math.sin(truck.facing);
  const cos = Math.cos(truck.facing);
  const halfX = 0.63 * Math.abs(cos) + 1.25 * Math.abs(sin);
  const halfZ = 0.63 * Math.abs(sin) + 1.25 * Math.abs(cos);
  const laneZ = getCarLaneZ(car.direction);
  return {
    x: Math.abs(car.x - truck.x) - (halfX + trafficConfig.carLength / 2),
    z: Math.abs(laneZ - truck.z) - (halfZ + trafficConfig.carWidth / 2),
  };
}

function expectNoTruckCarOverlap(state: GameState, carIndex = 0): void {
  // `away` keeps the last exit coordinates but has no physical truck.
  if (state.truck.phase === 'away') {
    return;
  }
  const gap = truckCarGap(state, carIndex);
  expect(gap.x >= 0 || gap.z >= 0).toBe(true);
}

function placeTruck(
  state: GameState,
  patch: Partial<GameState['truck']>,
): void {
  Object.assign(state.truck, {
    x: -2.2,
    z: getCarLaneZ(-1),
    facing: -Math.PI / 2,
    phase: 'arriving',
    routeLeg: 'overshoot',
    routeDistance: 0,
    phaseTimer: 0.45,
    nextArrivalTimer: 0,
    ...patch,
  });
}

/**
 * Places a same-lane queue of cars at the given X positions; remaining pool
 * cars stay delayed off-road.
 */
function placeCarQueue(
  state: GameState,
  xs: readonly number[],
  direction: 1 | -1 = -1,
): void {
  state.traffic.cars.forEach((car, index) => {
    car.direction = direction;
    car.delay = index < xs.length ? 0 : 999;
    car.x = index < xs.length ? (xs[index] ?? 0) : 200;
  });
}

/** Single active car in a chosen lane/position; the rest stay delayed away. */
function isolateCar(state: GameState, x: number, direction: 1 | -1 = -1): void {
  state.traffic.cars.forEach((car, index) => {
    car.direction = direction;
    car.delay = index === 0 ? 0 : 999;
    // Delayed cars are invisible and parked off-road so fixtures never
    // accidentally intersect the truck corridor.
    car.x = index === 0 ? x : 200;
  });
}

interface RunOptions {
  state: GameState;
  steps: number;
  onStep?: () => void;
}

function run({ state, steps, onStep }: RunOptions): void {
  for (let step = 0; step < steps; step += 1) {
    updateTruck(state, 0.05, []);
    updateTraffic(state, 0.05);
    expectNoSameLaneOverlap(state);
    onStep?.();
  }
}

describe('ambient traffic update', () => {
  it('activates simultaneous same-lane arrivals without deadlock or lane overlap', () => {
    const state = createInitialState();
    state.traffic.cars.forEach((car) => {
      car.direction = -1;
      car.delay = 0.05;
      car.x = 12;
    });

    const everSpawned = new Set<number>();
    for (let step = 0; step < 800; step += 1) {
      updateTraffic(state, 0.05);
      expectNoSameLaneOverlap(state);
      state.traffic.cars.forEach((car, index) => {
        if (car.delay <= 0) everSpawned.add(index);
      });
    }

    expect(everSpawned.size).toBe(state.traffic.cars.length);
  });

  it('holds cars behind a truck parked past the gate and releases them once it leaves', () => {
    const state = createInitialState();
    state.traffic.cars.forEach((car, index) => {
      car.direction = -1;
      car.delay = 0;
      car.x = 4 + index * 5;
    });
    placeTruck(state, { phase: 'arriving', routeLeg: 'overshoot' });

    // Keep stepping until the truck clears the road; westbound cars must still
    // be queued east of the truck instead of having driven through it.
    let held = Number.POSITIVE_INFINITY;
    for (let step = 0; step < 400; step += 1) {
      updateTruck(state, 0.05, []);
      updateTraffic(state, 0.05);
      const westbound = state.traffic.cars.filter(
        (car) => car.direction === -1 && car.delay <= 0,
      );
      if (westbound.length > 0) {
        held = Math.min(held, ...westbound.map((car) => car.x));
      }
      if (state.truck.phase !== 'arriving') {
        break;
      }
    }
    expect(state.truck.phase).not.toBe('arriving');
    expect(held).toBeGreaterThan(0.5);

    placeTruck(state, { phase: 'away' });
    let sawWestboundPass = false;
    run({
      state,
      steps: 300,
      onStep: () => {
        if (
          state.traffic.cars.some((car) => car.direction === -1 && car.x < -5)
        ) {
          sawWestboundPass = true;
        }
      },
    });
    expect(sawWestboundPass).toBe(true);
  });

  it('never drives the truck over a car waiting on the approach slot', () => {
    const state = createInitialState();
    isolateCar(state, 14.45);

    run({ state, steps: 900, onStep: () => expectNoTruckCarOverlap(state) });

    expect(['parked', 'loading', 'leaving', 'away']).toContain(
      state.truck.phase,
    );
  });

  it('backs a follower out of the reverse sweep and still finishes the maneuver', () => {
    const state = createInitialState();
    isolateCar(state, 2.05);
    placeTruck(state, {
      phase: 'arriving',
      routeLeg: 'reverse',
      routeDistance: 0,
    });

    run({ state, steps: 900, onStep: () => expectNoTruckCarOverlap(state) });

    // Car retreated east out of the sweep (or was recycled at the far end);
    // either way the truck finished backing in without touching it.
    const car = state.traffic.cars[0];
    const leftSweep = (car?.x ?? 0) > 4 || car?.x === undefined || car.x < -10;
    expect(leftSweep).toBe(true);
    expect(state.truck.routeDistance).toBeGreaterThan(5);
  });

  it('backs a 3-car queue up together when a reversing truck catches its leader', () => {
    const state = createInitialState();
    const route = getTruckManeuverRoute(state.islandSeed);
    const rear = 2.08 + trafficConfig.followMinGap + 1.4;
    placeCarQueue(state, [
      route.arrivalPoint.x - 0.2,
      route.arrivalPoint.x - 0.2 + rear,
      route.arrivalPoint.x - 0.2 + rear * 2,
    ]);
    placeTruck(state, {
      phase: 'arriving',
      routeLeg: 'reverse',
      routeDistance: 0,
      x: route.arrivalPoint.x,
      z: route.arrivalPoint.z,
    });
    const initial = state.traffic.cars.slice(0, 3).map((car) => car.x);
    const maxXs = [...initial];

    run({
      state,
      steps: 900,
      onStep: () => {
        expectNoSameLaneOverlap(state);
        state.traffic.cars.slice(0, 3).forEach((car, index) => {
          expectNoTruckCarOverlap(state, index);
          maxXs[index] = Math.max(maxXs[index] ?? 0, car.x);
        });
      },
    });

    // The whole queue backed east at some point with the caught leader.
    maxXs.forEach((x, index) => {
      expect(x).toBeGreaterThan((initial[index] ?? 0) + 0.01);
    });
    expect(state.truck.routeDistance).toBeGreaterThan(5);
  });

  it('clears a car from the exit turn before the truck drives through it', () => {
    const state = createInitialState();
    isolateCar(state, 4);
    placeTruck(state, {
      phase: 'leaving',
      routeLeg: 'exit',
      routeDistance: 0,
      x: 1,
      z: 12.5,
      facing: 0,
    });

    run({ state, steps: 900, onStep: () => expectNoTruckCarOverlap(state) });

    expect(state.truck.phase).toBe('away');
  });

  it('scales cars down at either road end independent of travel direction', () => {
    const inset = renderConfig.traffic.edgeInset;
    const roadSpan = { minX: -17, maxX: 17 };
    expect(getCarEdgeProgress({ x: roadSpan.minX + inset }, roadSpan)).toBe(0);
    expect(getCarEdgeProgress({ x: roadSpan.maxX - inset }, roadSpan)).toBe(0);
    expect(
      getCarEdgeProgress({ x: (roadSpan.minX + roadSpan.maxX) / 2 }, roadSpan),
    ).toBe(1);
  });
});

describe('night traffic density', () => {
  const { phases } = clockConfig;

  it('caps active cars at the configured night maximum', () => {
    const state = createInitialState();
    state.timeOfDay = phases.midnight;
    state.cheats.timeOverride = null;
    // Make every car ready to enter on the first tick.
    state.traffic.cars.forEach((car) => {
      car.delay = 0.01;
    });

    let peak = 0;
    for (let step = 0; step < 1200; step += 1) {
      updateTraffic(state, 0.05);
      const active = state.traffic.cars.filter((car) => car.delay <= 0);
      peak = Math.max(peak, active.length);
      expect(active.length).toBeLessThanOrEqual(trafficConfig.nightMaxCars);
    }
    expect(peak).toBeGreaterThan(0);
  });

  it('lets the full pool run during the day', () => {
    const state = createInitialState();
    state.timeOfDay = phases.noon;
    state.cheats.timeOverride = null;
    state.traffic.cars.forEach((car) => {
      car.delay = 0.01;
    });

    let peak = 0;
    for (let step = 0; step < 600; step += 1) {
      updateTraffic(state, 0.05);
      const active = state.traffic.cars.filter((car) => car.delay <= 0);
      peak = Math.max(peak, active.length);
    }
    expect(peak).toBe(renderConfig.traffic.carPoolSize);
  });

  it('drains toward the cap when night falls and respects the midnight override', () => {
    const state = createInitialState();
    state.timeOfDay = phases.noon;
    // Fill the road with the whole pool first.
    state.traffic.cars.forEach((car, index) => {
      car.direction = index % 2 === 0 ? 1 : -1;
      car.delay = 0;
      car.x = index % 2 === 0 ? -12 + index * 0.2 : 12 - index * 0.2;
    });
    for (let step = 0; step < 5; step += 1) {
      updateTraffic(state, 0.05);
    }
    expect(state.traffic.cars.every((car) => car.delay <= 0)).toBe(true);

    // Night falls: cars already on the road finish, then no new car enters
    // past the cap.
    state.timeOfDay = phases.dusk + 0.05;
    let sawReduced = false;
    for (let step = 0; step < 4000; step += 1) {
      updateTraffic(state, 0.05);
      const active = state.traffic.cars.filter((car) => car.delay <= 0);
      expect(active.length).toBeLessThanOrEqual(
        renderConfig.traffic.carPoolSize,
      );
      if (active.length <= trafficConfig.nightMaxCars) {
        sawReduced = true;
        // Once at/below the cap it must stay capped.
        for (let inner = 0; inner < 200; inner += 1) {
          updateTraffic(state, 0.05);
          expect(
            state.traffic.cars.filter((car) => car.delay <= 0).length,
          ).toBeLessThanOrEqual(trafficConfig.nightMaxCars);
        }
        break;
      }
    }
    expect(sawReduced).toBe(true);

    // Midnight cheat forces the cap even at noon: park the pool off-road and
    // let all four cars race to enter.
    state.timeOfDay = phases.noon;
    state.cheats.timeOverride = 'midnight';
    state.traffic.cars.forEach((car) => {
      car.delay = 0.01;
      car.x = 200;
    });
    let cheatPeak = 0;
    for (let step = 0; step < 400; step += 1) {
      updateTraffic(state, 0.05);
      const active = state.traffic.cars.filter((car) => car.delay <= 0);
      cheatPeak = Math.max(cheatPeak, active.length);
      expect(active.length).toBeLessThanOrEqual(trafficConfig.nightMaxCars);
    }
    expect(cheatPeak).toBeGreaterThan(0);
  });
});
