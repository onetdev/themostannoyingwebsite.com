import { simulationConfig, truckConfig } from '#/config';
import { getPickupTruckPrices } from '#/game/derived-stats';
import { tileRectToWorld } from '#/game/layout/grid';
import {
  generateIslandLayout,
  getCustomerAreaRects,
} from '#/game/layout/island-layout';
import {
  FARM_BOUNDS,
  TRUCK_PARKED_WORLD_BOUNDS,
} from '#/game/layout/positions';
import {
  PAVEMENT_ROWS,
  ROAD_ROWS,
  TRUCK_GATE_TILE_RECT,
} from '#/game/layout/spatial';
import { FARM_TILE_BOUNDS, GATE_TILE_RECT } from '#/game/layout/tile-map';
import {
  getTruckManeuverRoute,
  sampleTruckPolyline,
} from '#/game/layout/truck-maneuver';
import { parseSavedState } from '#/game/persistence';
import {
  PICKUP_TRUCK_ARRIVAL_POINT,
  PICKUP_TRUCK_OFFSCREEN,
  PICKUP_TRUCK_PARKED_FACING,
} from '#/game/progression';
import type { GameState, SimulationEvent } from '#/game/types';
import { getTruckObstacle } from './collision';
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
    const loading = step(state, truckConfig.parkSeconds + 0.2);
    expect(loading.truck.phase).toBe('loading');
  });

  it('loads carried eggs into the bed once the worker stands near the truck', () => {
    const parked = arriveTruck(createInitialState());
    const loading = step(parked, truckConfig.parkSeconds + 0.2);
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
      truckConfig.capacity - 8,
    );
  });

  it('loads only when the worker is close to the truck', () => {
    const parked = arriveTruck(createInitialState());
    const loading = step(parked, truckConfig.parkSeconds + 0.2);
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
    const loading = step(base, truckConfig.parkSeconds + 0.2);
    const withLoan: GameState = {
      ...loading,
      loans: [{ id: 'small', remaining: 1_000, paid: 0, milestonesReached: 0 }],
      worker: {
        ...loading.worker,
        x: PICKUP_TRUCK_ARRIVAL_POINT.x,
        z: PICKUP_TRUCK_ARRIVAL_POINT.z + 1,
        carriedRaw: truckConfig.capacity,
      },
    };
    const shipped = step(withLoan, 12, events);
    expect(shipped.truck.phase).not.toBe('loading');
    expect(shipped.stats.eggsShipped).toBe(40);
    expect(shipped.stats.truckTrips).toBe(1);
    expect(shipped.stats.eggsSold).toBe(40);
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
    const away = step(shipped, 6, events);
    expect(away.truck.phase).toBe('away');
    expect(events.some((event) => event.type === 'truck-departed')).toBe(true);
    expect(leavingZ).toBeGreaterThanOrEqual(PICKUP_TRUCK_ARRIVAL_POINT.z);
    expect(away.truck.nextArrivalTimer).toBeGreaterThan(0);
    expect(Math.abs(away.truck.z - PICKUP_TRUCK_OFFSCREEN.z)).toBeLessThan(
      truckConfig.driveSpeed,
    );
  });

  it('leaves with a partial load after the patience window', () => {
    const events: SimulationEvent[] = [];
    const parked = arriveTruck(createInitialState());
    const loading = step(parked, truckConfig.parkSeconds + 0.2);
    const withLoad: GameState = {
      ...loading,
      worker: {
        ...loading.worker,
        x: PICKUP_TRUCK_ARRIVAL_POINT.x,
        z: PICKUP_TRUCK_ARRIVAL_POINT.z + 1,
        carriedRaw: truckConfig.capacity,
      },
    };
    // Load one egg, then walk away so loading stalls.
    const started = step(withLoad, 0.3, events);
    expect(getPickupTruckLoad(started.truck)).toBeGreaterThan(0);
    const stalled: GameState = {
      ...started,
      worker: { ...started.worker, x: -8, z: -8 },
    };
    const left = step(stalled, truckConfig.maxWaitSeconds + 1, events);
    expect(left.truck.phase).not.toBe('loading');
    expect(
      events.some((event) => event.type === 'truck-sold' && event.count > 0),
    ).toBe(true);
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

  it('yields while reversing to an employee behind it and resumes once clear', () => {
    const base = createInitialState();
    const route = getTruckManeuverRoute(base.islandSeed);
    const startDistance = 0.8;
    const start = sampleTruckPolyline(route.reversePolyline, startDistance);
    const facing = Math.atan2(-start.tangent.x, -start.tangent.z);
    const events: SimulationEvent[] = [];
    const arriving: GameState = {
      ...base,
      truck: {
        ...base.truck,
        phase: 'arriving',
        routeLeg: 'reverse',
        routeDistance: startDistance,
        x: start.point.x,
        z: start.point.z,
        facing,
      },
      employees: {
        ...base.employees,
        // Standing directly behind the rear bumper (opposite cab forward).
        autoCollector: {
          ...base.employees.autoCollector,
          x: start.point.x - Math.sin(facing) * 2.1,
          z: start.point.z - Math.cos(facing) * 2.1,
        },
      },
    };
    for (let i = 0; i < 5; i += 1) {
      updateTruck(arriving, 0.05, events);
    }
    // Fully paused while an employee stands directly behind the reversing truck.
    expect(arriving.truck.x).toBeCloseTo(start.point.x, 6);
    expect(arriving.truck.z).toBeCloseTo(start.point.z, 6);

    // Clear the employee and the truck completes arrival facing the road.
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
    expect(current.truck.phase).toBe('parked');
    expect(current.truck.facing).toBeCloseTo(PICKUP_TRUCK_PARKED_FACING, 4);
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
    const loading = step(parked, truckConfig.parkSeconds + 0.2);
    const blocker = getTruckObstacle(loading.truck);
    expect(blocker).not.toBeNull();
    if (!blocker) return;
    // Approach from the west lane edge; the worker must stop outside the truck.
    const start: GameState = {
      ...loading,
      worker: {
        ...loading.worker,
        x: blocker.minX - simulationConfig.worker.radius - 0.3,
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
        obstacle.minX - simulationConfig.worker.radius + 0.001,
      );
    }
    expect(current.worker.x).toBeLessThanOrEqual(
      blocker.minX - simulationConfig.worker.radius + 0.001,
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
    // Backing in keeps the cab facing the road through parking and loading.
    const loading = step(state, truckConfig.parkSeconds + 0.2);
    expect(loading.truck.facing).toBeCloseTo(0, 4);
  });
});

interface TruckSnapshot {
  x: number;
  z: number;
  facing: number;
  phase: GameState['truck']['phase'];
  routeLeg: GameState['truck']['routeLeg'];
}

/** X coordinates of polygon corners/edge-crossings inside a Z strip. */
function polygonXInStrip(
  corners: readonly { x: number; z: number }[],
  minZ: number,
  maxZ: number,
): number[] {
  const xs: number[] = [];
  for (let index = 0; index < corners.length; index += 1) {
    const a = corners[index];
    const b = corners[(index + 1) % corners.length];
    if (!a || !b) continue;
    if (a.z >= minZ && a.z <= maxZ) xs.push(a.x);
    if ((a.z - minZ) * (b.z - minZ) < 0) {
      const t = (minZ - a.z) / (b.z - a.z);
      xs.push(a.x + (b.x - a.x) * t);
    }
    if ((a.z - maxZ) * (b.z - maxZ) < 0) {
      const t = (maxZ - a.z) / (b.z - a.z);
      xs.push(a.x + (b.x - a.x) * t);
    }
  }
  return xs;
}

function truckBodyCorners(x: number, z: number, facing: number) {
  // Model front is +Z: local (0,0,1) rotated by facing is (sin f, cos f).
  const fx = Math.sin(facing);
  const fz = Math.cos(facing);
  const rx = fz;
  const rz = -fx;
  const halfWidth = truckConfig.bodyHalfWidth;
  const halfLength = truckConfig.bodyHalfLength;
  return [
    [-halfWidth, -halfLength],
    [halfWidth, -halfLength],
    [halfWidth, halfLength],
    [-halfWidth, halfLength],
  ].map(([cr = 0, cf = 0]) => ({
    x: x + rx * cr + fx * cf,
    z: z + rz * cr + fz * cf,
  }));
}

describe('4-step truck gate maneuver', () => {
  it.each([undefined, 42])(
    'approaches west, stops past gate, reverses in facing road and exits left (seed %s)',
    (seed) => {
      const base = createInitialState(seed);
      const roadRect = getCustomerAreaRects(
        generateIslandLayout(base.islandSeed),
      ).road;
      const roadBounds = tileRectToWorld(roadRect);
      const gateBounds = tileRectToWorld(GATE_TILE_RECT);
      const fenceBounds = tileRectToWorld(TRUCK_GATE_TILE_RECT);
      const events: SimulationEvent[] = [];
      base.truck.nextArrivalTimer = 0;

      const dt = 0.05;
      const snapshots: TruckSnapshot[] = [];
      let departed = false;
      for (let tick = 0; tick < 2400; tick += 1) {
        updateTruck(base, dt, events);
        snapshots.push({
          x: base.truck.x,
          z: base.truck.z,
          facing: base.truck.facing,
          phase: base.truck.phase,
          routeLeg: base.truck.routeLeg,
        });
        if (events.some((event) => event.type === 'truck-departed')) {
          departed = true;
          break;
        }
      }

      expect(departed).toBe(true);
      const arriving = snapshots.filter((s) => s.phase === 'arriving');
      const reverse = arriving.filter((s) => s.routeLeg === 'reverse');
      const overshoot = arriving.filter((s) => s.routeLeg === 'overshoot');
      const leaving = snapshots.filter((s) => s.phase === 'leaving');

      // Step 1: starts on the main road's westbound lane facing west, moves west.
      const first = arriving[0];
      expect(first).toBeDefined();
      const roadMinZ = FARM_TILE_BOUNDS.maxTZ + PAVEMENT_ROWS;
      expect(first?.z).toBeGreaterThanOrEqual(roadMinZ);
      expect(first?.z).toBeLessThanOrEqual(roadMinZ + ROAD_ROWS);
      expect(first?.facing).toBeCloseTo(-Math.PI / 2, 3);
      const approachX = arriving
        .filter((s) => s.routeLeg === 'approach')
        .map((s) => s.x);
      expect(approachX[approachX.length - 1]).toBeLessThan(approachX[0] ?? 0);

      // Step 2: stops past the gate (west of gate opening) and holds still.
      expect(overshoot.length).toBeGreaterThan(0);
      for (const snap of overshoot) {
        expect(snap.x).toBeLessThan(gateBounds.minX);
      }
      expect(Math.min(...approachX)).toBeLessThan(gateBounds.minX - 1);
      const overX = overshoot.map((s) => s.x);
      expect(Math.max(...overX) - Math.min(...overX)).toBeLessThan(1e-6);

      // Step 3: reverses into the parking spot with cab facing the road south.
      expect(reverse.length).toBeGreaterThan(0);
      const parkedSnap = snapshots.find((s) => s.phase === 'parked');
      expect(parkedSnap).toBeDefined();
      expect(parkedSnap?.x).toBeCloseTo(PICKUP_TRUCK_ARRIVAL_POINT.x, 4);
      expect(parkedSnap?.z).toBeCloseTo(PICKUP_TRUCK_ARRIVAL_POINT.z, 4);
      expect(parkedSnap?.facing).toBeCloseTo(0, 4);
      expect(reverse.some((s) => s.z > roadMinZ)).toBe(true);

      // Steps 3 & 4 never clip the gate fence posts with the truck body.
      for (const snap of [...reverse, ...leaving]) {
        const corners = truckBodyCorners(snap.x, snap.z, snap.facing);
        const xs = polygonXInStrip(corners, fenceBounds.minZ, fenceBounds.maxZ);
        for (const x of xs) {
          expect(x).toBeGreaterThan(gateBounds.minX + 0.05);
          expect(x).toBeLessThan(gateBounds.maxX - 0.05);
        }
      }

      // Step 4: exits and turns left (east, facing = +π/2) into the road and
      // drives clear without ever swinging into the sea south of the road.
      expect(leaving.length).toBeGreaterThan(0);
      expect(leaving.some((s) => Math.abs(s.facing - Math.PI / 2) < 0.05)).toBe(
        true,
      );
      for (const snap of leaving) {
        const bodyMaxZ = Math.max(
          ...truckBodyCorners(snap.x, snap.z, snap.facing).map((c) => c.z),
        );
        expect(bodyMaxZ).toBeLessThanOrEqual(roadBounds.maxZ - 0.01);
      }
      expect(base.truck.phase).toBe('away');
      expect(base.truck.nextArrivalTimer).toBeGreaterThan(0);
    },
  );
});
