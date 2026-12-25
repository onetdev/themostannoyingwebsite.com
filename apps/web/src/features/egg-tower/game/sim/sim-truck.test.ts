import {
  FARM_BOUNDS,
  getPickupTruckPrices,
  PICKUP_TRUCK_ARRIVAL_POINT,
  PICKUP_TRUCK_CAPACITY,
  PICKUP_TRUCK_DRIVE_SPEED,
  PICKUP_TRUCK_MAX_WAIT_SECONDS,
  PICKUP_TRUCK_OFFSCREEN,
  PICKUP_TRUCK_PARK_SECONDS,
  PICKUP_TRUCK_PARKED_FACING,
  TRUCK_PARKED_WORLD_BOUNDS,
} from '../config';
import { parseSavedState } from '../persistence';
import type { GameState, SimulationEvent } from '../types';
import { getTruckObstacle, WORKER_RADIUS } from './collision';
import { createInitialState } from './create-state';
import {
  getPickupTruckFreeSpace,
  getPickupTruckLoad,
  updateTruck,
} from './sim-truck';
import { stepSimulation } from './simulation';

const IDLE = { move: { x: 0, z: 0 } };

function step(
  state: GameState,
  seconds: number,
  events: SimulationEvent[] = [],
): GameState {
  const dt = 0.05;
  let current = state;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i += 1) {
    current = stepSimulation(current, IDLE, dt, events);
  }
  return current;
}

function arriveTruck(
  state: GameState,
  events: SimulationEvent[] = [],
): GameState {
  const ready: GameState = {
    ...state,
    truck: {
      ...state.truck,
      phase: 'away',
      nextArrivalTimer: 0,
    },
  };
  const dt = 0.05;
  let current = ready;
  for (let i = 0; i < 400; i += 1) {
    current = stepSimulation(current, IDLE, dt, events);
    if (current.truck.phase !== 'away' && current.truck.phase !== 'arriving') {
      break;
    }
  }
  return current;
}

describe('pickup truck', () => {
  it('prices truck loads far below walk-up customer prices (flat, base-only)', () => {
    const state = createInitialState();
    const prices = getPickupTruckPrices(state.upgrades);
    expect(prices.raw).toBeLessThan(3);
    expect(prices.cooked).toBeLessThan(7);
    expect(prices.raw).toBeGreaterThan(0);
    expect(prices.cooked).toBeGreaterThan(prices.raw);
    // Flat economy: no market/kitchen/worker multipliers bump the payout.
    const upgraded = getPickupTruckPrices({
      ...state.upgrades,
      kitchen: 3,
    });
    expect(upgraded.raw).toBe(prices.raw);
    expect(upgraded.cooked).toBe(prices.cooked);
  });

  it('arrives through the gate and parks inside the yard', () => {
    const events: SimulationEvent[] = [];
    const state = arriveTruck(createInitialState(), events);
    expect(state.truck.phase).toBe('parked');
    expect(state.truck.x).toBeCloseTo(PICKUP_TRUCK_ARRIVAL_POINT.x, 4);
    expect(state.truck.z).toBeCloseTo(PICKUP_TRUCK_ARRIVAL_POINT.z, 4);
    expect(events.some((event) => event.type === 'truck-arrived')).toBe(true);
    // Parked for a short beat before loading opens.
    const loading = step(state, PICKUP_TRUCK_PARK_SECONDS + 0.2);
    expect(loading.truck.phase).toBe('loading');
  });

  it('loads carried eggs into the bed once the worker stands near the truck', () => {
    const parked = arriveTruck(createInitialState());
    const loading = step(parked, PICKUP_TRUCK_PARK_SECONDS + 0.2);
    const nearby: GameState = {
      ...loading,
      worker: {
        ...loading.worker,
        x: PICKUP_TRUCK_ARRIVAL_POINT.x,
        z: PICKUP_TRUCK_ARRIVAL_POINT.z + 1.2,
        carriedRaw: 5,
        carriedCooked: 3,
      },
    };
    const loaded = step(nearby, 2);
    expect(getPickupTruckLoad(loaded.truck)).toBe(8);
    expect(loaded.truck.loadCooked).toBe(3);
    expect(loaded.truck.loadRaw).toBe(5);
    expect(loaded.worker.carriedRaw).toBe(0);
    expect(loaded.worker.carriedCooked).toBe(0);
    expect(getPickupTruckFreeSpace(loaded.truck)).toBe(
      PICKUP_TRUCK_CAPACITY - 8,
    );
  });

  it('loads only when the worker is close to the truck', () => {
    const parked = arriveTruck(createInitialState());
    const loading = step(parked, PICKUP_TRUCK_PARK_SECONDS + 0.2);
    const far: GameState = {
      ...loading,
      worker: {
        ...loading.worker,
        x: PICKUP_TRUCK_ARRIVAL_POINT.x + 8,
        z: PICKUP_TRUCK_ARRIVAL_POINT.z,
        carriedRaw: 6,
      },
    };
    const waited = step(far, 2);
    expect(getPickupTruckLoad(waited.truck)).toBe(0);
    expect(waited.worker.carriedRaw).toBe(6);
  });

  it('drives off once full and pays the reduced truck price through loans', () => {
    const events: SimulationEvent[] = [];
    const base = arriveTruck(createInitialState());
    const loading = step(base, PICKUP_TRUCK_PARK_SECONDS + 0.2);
    const withLoan: GameState = {
      ...loading,
      loans: [{ id: 'small', remaining: 1_000, paid: 0, milestonesReached: 0 }],
      worker: {
        ...loading.worker,
        x: PICKUP_TRUCK_ARRIVAL_POINT.x,
        z: PICKUP_TRUCK_ARRIVAL_POINT.z + 1,
        carriedRaw: PICKUP_TRUCK_CAPACITY,
      },
    };
    const shipped = step(withLoan, 12, events);
    expect(shipped.truck.phase).not.toBe('loading');
    expect(shipped.stats.eggsShipped).toBe(PICKUP_TRUCK_CAPACITY);
    expect(shipped.stats.truckTrips).toBe(1);
    expect(shipped.stats.eggsSold).toBe(PICKUP_TRUCK_CAPACITY);
    const sold = events.find((event) => event.type === 'truck-sold');
    expect(sold).toBeDefined();
    if (sold?.type === 'truck-sold') {
      // Reduced per-egg rate: 40 raw eggs at $1.10 = $44 gross.
      expect(sold.gross).toBeCloseTo(44, 2);
      expect(sold.garnish).toBeGreaterThan(0);
      expect(sold.wallet).toBeLessThan(sold.gross);
    }
    // The loan took its garnish from the truck sale.
    expect(shipped.loans[0]?.remaining).toBeLessThan(1_000);
    const leavingZ = shipped.truck.z;
    const away = step(shipped, 6);
    expect(away.truck.phase).toBe('away');
    expect(events.some((event) => event.type === 'truck-departed')).toBe(true);
    expect(leavingZ).toBeGreaterThanOrEqual(PICKUP_TRUCK_ARRIVAL_POINT.z);
    expect(away.truck.nextArrivalTimer).toBeGreaterThan(0);
    expect(Math.abs(away.truck.z - PICKUP_TRUCK_OFFSCREEN.z)).toBeLessThan(
      PICKUP_TRUCK_DRIVE_SPEED,
    );
  });

  it('leaves with a partial load after the patience window', () => {
    const events: SimulationEvent[] = [];
    const parked = arriveTruck(createInitialState());
    const loading = step(parked, PICKUP_TRUCK_PARK_SECONDS + 0.2);
    const withLoad: GameState = {
      ...loading,
      worker: {
        ...loading.worker,
        x: PICKUP_TRUCK_ARRIVAL_POINT.x,
        z: PICKUP_TRUCK_ARRIVAL_POINT.z + 1,
        carriedRaw: PICKUP_TRUCK_CAPACITY,
      },
    };
    // Load one egg, then walk away so loading stalls.
    const started = step(withLoad, 0.3, events);
    expect(getPickupTruckLoad(started.truck)).toBeGreaterThan(0);
    const stalled: GameState = {
      ...started,
      worker: { ...started.worker, x: -8, z: -8 },
    };
    const left = step(stalled, PICKUP_TRUCK_MAX_WAIT_SECONDS + 1, events);
    expect(left.truck.phase).not.toBe('loading');
    expect(
      events.some((event) => event.type === 'truck-sold' && event.count > 0),
    ).toBe(true);
  });

  it('drives in from offscreen toward the parking spot', () => {
    const state = createInitialState();
    const arriving: GameState = {
      ...state,
      truck: {
        ...state.truck,
        phase: 'arriving',
        x: PICKUP_TRUCK_OFFSCREEN.x,
        z: PICKUP_TRUCK_OFFSCREEN.z,
      },
    };
    const events: SimulationEvent[] = [];
    const midway = step(arriving, 1, events);
    expect(midway.truck.phase).toBe('arriving');
    expect(midway.truck.z).toBeLessThan(PICKUP_TRUCK_OFFSCREEN.z);
    expect(midway.truck.z).toBeGreaterThan(PICKUP_TRUCK_ARRIVAL_POINT.z);
    const arrived = step(midway, 4, events);
    expect(['parked', 'loading']).toContain(arrived.truck.phase);
    expect(events.some((event) => event.type === 'truck-arrived')).toBe(true);
  });

  it('keeps an idle worker-loading state at rest when the truck is away', () => {
    const state = createInitialState();
    const events: SimulationEvent[] = [];
    updateTruck(state, 0.05, events);
    expect(state.truck.phase).toBe('away');
  });

  it('empties the trash bin on every visit', () => {
    const events: SimulationEvent[] = [];
    const base = createInitialState();
    const withTrash: GameState = {
      ...base,
      buildings: {
        ...base.buildings,
        trash: { ...base.buildings.trash, units: 4 },
      },
    };
    const arrived = arriveTruck(withTrash, events);
    expect(events.some((event) => event.type === 'truck-arrived')).toBe(true);
    expect(arrived.buildings.trash.units).toBe(0);
  });

  it('yields to an employee standing in its path and resumes once clear', () => {
    const base = createInitialState();
    const events: SimulationEvent[] = [];
    const arriving: GameState = {
      ...base,
      truck: {
        ...base.truck,
        phase: 'arriving',
        x: PICKUP_TRUCK_ARRIVAL_POINT.x,
        z: PICKUP_TRUCK_ARRIVAL_POINT.z - 0.5,
        facing: PICKUP_TRUCK_PARKED_FACING,
      },
      employees: {
        ...base.employees,
        autoCollector: {
          ...base.employees.autoCollector,
          x: PICKUP_TRUCK_ARRIVAL_POINT.x,
          z: PICKUP_TRUCK_ARRIVAL_POINT.z,
        },
      },
    };
    updateTruck(arriving, 0.05, events);
    // The truck barely moved (paused) while the employee blocks the bay.
    expect(
      Math.abs(arriving.truck.z - (PICKUP_TRUCK_ARRIVAL_POINT.z - 0.5)),
    ).toBeLessThan(PICKUP_TRUCK_DRIVE_SPEED * 0.05 + 1e-6);

    // Clear the employee and the truck completes arrival.
    const cleared: GameState = {
      ...arriving,
      employees: {
        ...arriving.employees,
        autoCollector: { ...arriving.employees.autoCollector, x: 20, z: -5 },
      },
    };
    const current = cleared;
    for (let i = 0; i < 200; i += 1) {
      updateTruck(current, 0.05, events);
      if (current.truck.phase !== 'arriving') {
        break;
      }
    }
    expect(current.truck.phase).not.toBe('arriving');
  });

  it('persists the truck state and clamps invalid saved values', () => {
    const base = createInitialState();
    const saved = JSON.parse(
      JSON.stringify({
        ...base,
        truck: {
          phase: 'loading',
          x: 3.6,
          z: 4.7,
          facing: 0,
          loadRaw: 12,
          loadCooked: 5,
          phaseTimer: 3,
          nextArrivalTimer: 60,
          loadTimer: 0.5,
        },
        stats: { ...base.stats, eggsShipped: 17, truckTrips: 1 },
      }),
    );
    const parsed = parseSavedState(saved);
    // Truck position/phase is transient world data and re-seeds on load.
    expect(parsed.truck.phase).toBe('away');
    expect(parsed.truck.x).toBe(PICKUP_TRUCK_OFFSCREEN.x);
    expect(parsed.stats.eggsShipped).toBe(17);
    expect(parsed.stats.truckTrips).toBe(1);

    const bad = parseSavedState({
      ...JSON.parse(JSON.stringify(base)),
      truck: { phase: 'bogus', loadRaw: 999, loadCooked: -5, x: 'no' },
    });
    expect(bad.truck.phase).toBe('away');
    expect(bad.truck.loadRaw).toBe(0);
    expect(bad.truck.loadCooked).toBe(0);
    expect(bad.truck.x).toBe(PICKUP_TRUCK_OFFSCREEN.x);
  });

  it('blocks the worker from walking into the parked and arriving truck', () => {
    const parked = arriveTruck(createInitialState());
    const loading = step(parked, PICKUP_TRUCK_PARK_SECONDS + 0.2);
    const blocker = getTruckObstacle(loading.truck);
    expect(blocker).not.toBeNull();
    if (!blocker) return;
    // Approach from the west lane edge; the worker must stop outside the truck.
    const start: GameState = {
      ...loading,
      worker: {
        ...loading.worker,
        x: blocker.minX - WORKER_RADIUS - 0.3,
        z: (blocker.minZ + blocker.maxZ) / 2,
        target: null,
        path: [],
      },
    };
    let current = start;
    for (let i = 0; i < 30; i += 1) {
      current = stepSimulation(current, { move: { x: 1, z: 0 } }, 0.05);
      const obstacle = getTruckObstacle(current.truck);
      if (!obstacle) continue;
      expect(current.worker.x).toBeLessThanOrEqual(
        obstacle.minX - WORKER_RADIUS + 0.001,
      );
    }
    expect(current.worker.x).toBeLessThanOrEqual(
      blocker.minX - WORKER_RADIUS + 0.001,
    );

    // While the truck drives in through the gate its footprint still blocks.
    const arriving: GameState = {
      ...createInitialState(),
      truck: {
        ...createInitialState().truck,
        phase: 'arriving',
        x: 4,
        z: 5.2,
      },
    };
    const moving = getTruckObstacle(arriving.truck);
    expect(moving).not.toBeNull();
    if (moving) {
      // The moving truck box follows its exact world position at 2×3.
      expect(moving.maxX - moving.minX).toBe(2);
      expect(moving.maxZ - moving.minZ).toBe(3);
      expect((moving.minX + moving.maxX) / 2).toBeCloseTo(4, 5);
      expect((moving.minZ + moving.maxZ) / 2).toBeCloseTo(5.2, 5);
    }
  });

  it('parks one tile from the south fence and faces the road', () => {
    // The parked footprint sits on the gate-adjacent tile row: its south edge
    // is exactly the farm fence line (maxZ), one tile closer to the road than
    // the two-row-yards layout would allow.
    expect(TRUCK_PARKED_WORLD_BOUNDS.maxZ).toBe(FARM_BOUNDS.maxZ);
    // The truck fills the three tiles directly north of the gate so its
    // southern edge reaches the fence line, one tile closer to the road.
    expect(FARM_BOUNDS.maxZ - TRUCK_PARKED_WORLD_BOUNDS.minZ).toBe(3);
    const state = arriveTruck(createInitialState());
    expect(state.truck.z).toBeCloseTo(
      (TRUCK_PARKED_WORLD_BOUNDS.minZ + TRUCK_PARKED_WORLD_BOUNDS.maxZ) / 2,
      4,
    );
    // Cab faces south toward the road (+Z, facing = 0) while parked.
    expect(state.truck.facing).toBeCloseTo(PICKUP_TRUCK_PARKED_FACING, 4);
    expect(state.truck.facing).toBeCloseTo(0, 4);
    // Backing in keeps that facing through arrival, parking and leaving.
    const loading = step(state, PICKUP_TRUCK_PARK_SECONDS + 0.2);
    expect(loading.truck.facing).toBeCloseTo(0, 4);
  });
});
