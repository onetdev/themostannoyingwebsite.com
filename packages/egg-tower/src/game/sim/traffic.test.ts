import { renderConfig, trafficConfig } from '#/config';
import { createInitialState } from '#/game/sim/create-state';
import { updateTruck } from '#/game/sim/sim-truck';
import type { GameState } from '#/game/types';
import { updateTraffic } from './traffic';
import { getCarOpacity } from './traffic-layout';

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
  const laneZ = 16 + car.direction * 0.5;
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
    z: 15.5,
    facing: -Math.PI / 2,
    phase: 'arriving',
    routeLeg: 'overshoot',
    routeDistance: 0,
    phaseTimer: 0.45,
    nextArrivalTimer: 0,
    ...patch,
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

  it('fades cars at either road end independent of travel direction', () => {
    const inset = renderConfig.traffic.edgeInset;
    const roadSpan = { minX: -17, maxX: 17 };
    expect(getCarOpacity({ x: roadSpan.minX + inset }, roadSpan)).toBe(0);
    expect(getCarOpacity({ x: roadSpan.maxX - inset }, roadSpan)).toBe(0);
    expect(
      getCarOpacity({ x: (roadSpan.minX + roadSpan.maxX) / 2 }, roadSpan),
    ).toBe(1);
  });
});
