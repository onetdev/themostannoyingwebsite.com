import { renderConfig, trafficConfig } from '#/config';
import type { PickupTruckState } from '#/game/types';
import type { FarmWorld } from '#/render/core/world';
import { createFarmWorld } from '#/render/core/world';
import { createTraffic, type Traffic, updateTraffic } from './traffic';

function expectNoSameLaneOverlap(traffic: Traffic): void {
  const { carLength } = trafficConfig;
  const cars = traffic.cars;
  for (let a = 0; a < cars.length; a += 1) {
    for (let b = a + 1; b < cars.length; b += 1) {
      const first = cars[a];
      const second = cars[b];
      if (!first || !second) continue;
      if (
        first.state.direction !== second.state.direction ||
        first.state.delay > 0 ||
        second.state.delay > 0
      ) {
        continue;
      }
      expect(Math.abs(first.state.x - second.state.x)).toBeGreaterThanOrEqual(
        carLength - 1e-6,
      );
    }
  }
}

function makeTruckState(patch: Partial<PickupTruckState>): PickupTruckState {
  return {
    phase: 'arriving',
    x: -2.2,
    z: 15.5,
    facing: -Math.PI / 2,
    loadRaw: 0,
    loadCooked: 0,
    phaseTimer: 0.45,
    nextArrivalTimer: 0,
    loadTimer: 0,
    routeLeg: 'overshoot',
    routeDistance: 0,
    ...patch,
  };
}

interface RunStepsOptions {
  world: FarmWorld;
  traffic: Traffic;
  steps: number;
  truck?: PickupTruckState;
  onStep?: () => void;
}

function runSteps({
  world,
  traffic,
  steps,
  truck,
  onStep,
}: RunStepsOptions): void {
  const dt = 0.05;
  for (let step = 0; step < steps; step += 1) {
    updateTraffic(world, traffic, dt, truck);
    expectNoSameLaneOverlap(traffic);
    onStep?.();
  }
}

describe('ambient traffic update', () => {
  it('activates simultaneous same-lane arrivals without deadlock or lane overlap', () => {
    const world = createFarmWorld(null);
    const traffic = createTraffic(world, () => 0.3);
    // Force every car into the same westbound lane with identical tiny delays.
    traffic.cars.forEach((car) => {
      car.state.direction = -1;
      car.state.delay = 0.05;
      car.state.x = 12;
    });

    const everSpawned = new Set<number>();
    for (let step = 0; step < 800; step += 1) {
      updateTraffic(world, traffic, 0.05);
      expectNoSameLaneOverlap(traffic);
      traffic.cars.forEach((car, index) => {
        if (car.state.delay <= 0) everSpawned.add(index);
      });
    }

    expect(everSpawned.size).toBe(traffic.cars.length);
    world.dispose();
  });

  it('holds cars behind a truck parked past the gate and releases them once it leaves', () => {
    const world = createFarmWorld(null);
    const traffic = createTraffic(world, () => 0.1);
    // Place a queue of westbound cars clear behind the overshoot stop (x=-2.2).
    traffic.cars.forEach((car, index) => {
      car.state.direction = -1;
      car.state.delay = 0;
      car.state.x = 4 + index * 5;
    });
    const truck = makeTruckState({});

    runSteps({ world, traffic, steps: 100, truck });
    // Lead car queued outside the truck footprint instead of driving through.
    const lead = Math.min(...traffic.cars.map((car) => car.state.x));
    expect(lead).toBeGreaterThan(0.5);

    // Truck away (parked in yard / left): westbound cars flow past the gate X.
    // Latch the crossing flag so later exit-rerolls cannot flip it back.
    const away = makeTruckState({ phase: 'away' });
    let sawWestboundPass = false;
    runSteps({
      world,
      traffic,
      steps: 300,
      truck: away,
      onStep: () => {
        if (
          traffic.cars.some(
            (car) => car.state.direction === -1 && car.state.x < -5,
          )
        ) {
          sawWestboundPass = true;
        }
      },
    });
    expect(sawWestboundPass).toBe(true);
    world.dispose();
  });
});
