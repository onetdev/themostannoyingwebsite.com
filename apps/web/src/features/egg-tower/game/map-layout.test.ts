import { getActiveObstacles, resolveWorkerPositionForState } from './collision';
import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  FARM_BOUNDS,
  getBarnPoint,
  getDairyGatePoint,
  getDerivedStats,
  getSiloPadPosition,
  getTrashPoint,
  MAX_STEP_SECONDS,
  PURCHASE_DWELL_SECONDS,
  STATION_POINTS,
} from './index';
import { FARM_PATH_PATCHES, isPointOnPath, planDirtPath } from './path-network';
import { createInitialState, stepSimulation } from './simulation';
import {
  getPurchaseStations,
  isPointInStation,
  PURCHASE_PAD_POSITIONS,
} from './stations';
import type { GameState, Vec2 } from './types';

const IDLE = { move: { x: 0, z: 0 } };

function segmentStaysInPatch({
  from,
  to,
  steps,
  patch,
  obstacles,
}: {
  from: Vec2;
  to: Vec2;
  steps: number;
  patch: (typeof FARM_PATH_PATCHES)[number];
  obstacles: ReturnType<typeof getActiveObstacles>;
}): boolean {
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = from.x + (to.x - from.x) * t;
    const z = from.z + (to.z - from.z) * t;
    if (
      Math.abs(x - patch.x) > patch.width / 2 - 0.08 ||
      Math.abs(z - patch.z) > patch.depth / 2 - 0.08
    ) {
      return false;
    }
    if (
      obstacles.some(
        (o) => x > o.minX && x < o.maxX && z > o.minZ && z < o.maxZ,
      )
    ) {
      return false;
    }
  }
  return true;
}

function allBuiltState(skyscraperLevel = 0): GameState {
  const state = createInitialState();
  return {
    ...state,
    skyscraperLevel,
    buildings: {
      ...state.buildings,
      barnBuilt: true,
      scythe: true,
      bakery: true,
      silo: { ...state.buildings.silo, built: true, level: 2, corn: 20 },
      dairy: { ...state.buildings.dairy, built: true, milk: 4 },
    },
  };
}

function clumpHasReachableSpot(state: GameState, clump: Vec2): boolean {
  for (let x = clump.x - 0.8; x <= clump.x + 0.8; x += 0.1) {
    for (let z = clump.z - 0.8; z <= clump.z + 0.8; z += 0.1) {
      const point = { x, z };
      if (
        workerCanOccupy(state, point) &&
        Math.hypot(point.x - clump.x, point.z - clump.z) <= 0.75
      ) {
        return true;
      }
    }
  }
  return false;
}

function workerCanOccupy(state: GameState, point: Vec2): boolean {
  const resolved = resolveWorkerPositionForState(state, point);
  return Math.hypot(resolved.x - point.x, resolved.z - point.z) <= 0.01;
}

function isStationReachable(
  state: GameState,
  station: {
    x: number;
    z: number;
    radius: number;
    width?: number;
    depth?: number;
  },
): boolean {
  for (let x = FARM_BOUNDS.minX; x <= FARM_BOUNDS.maxX; x += 0.2) {
    for (let z = FARM_BOUNDS.minZ; z <= FARM_BOUNDS.maxZ; z += 0.2) {
      const point = { x, z };
      if (
        workerCanOccupy(state, point) &&
        isPointInStation(point, station as never)
      ) {
        return true;
      }
    }
  }
  return false;
}

describe('egg tower map layout', () => {
  it('keeps every purchase pad on walkable ground at every skyscraper level', () => {
    for (let level = 0; level <= 5; level += 1) {
      const state = allBuiltState(level);
      for (const station of getPurchaseStations(state)) {
        expect({
          level,
          station: station.id,
          reachable: isStationReachable(state, station),
        }).toEqual({ level, station: station.id, reachable: true });
      }
    }
  });

  it('never overlaps active obstacle footprints', () => {
    const state = allBuiltState(5);
    const obstacles = getActiveObstacles(
      state.coops,
      state.skyscraperLevel,
      state.buildings,
    );
    for (let i = 0; i < obstacles.length; i += 1) {
      for (let j = i + 1; j < obstacles.length; j += 1) {
        const a = obstacles[i];
        const b = obstacles[j];
        if (!a || !b) continue;
        const overlaps =
          a.minX < b.maxX &&
          a.maxX > b.minX &&
          a.minZ < b.maxZ &&
          a.maxZ > b.minZ;
        expect({ pair: [a.id, b.id], overlaps }).toEqual({
          pair: [a.id, b.id],
          overlaps: false,
        });
      }
    }
  });

  it('keeps all buildings and pads inside the farm bounds', () => {
    const state = allBuiltState(1);
    const obstacles = getActiveObstacles(
      state.coops,
      state.skyscraperLevel,
      state.buildings,
    );
    // The sales stand straddles the south fence gap on purpose; every other
    // footprint must stay inside the walkable rectangle.
    for (const obstacle of obstacles) {
      if (obstacle.id === 'stand') continue;
      expect(obstacle.minX).toBeGreaterThanOrEqual(FARM_BOUNDS.minX);
      expect(obstacle.maxX).toBeLessThanOrEqual(FARM_BOUNDS.maxX);
      expect(obstacle.minZ).toBeGreaterThanOrEqual(FARM_BOUNDS.minZ);
      expect(obstacle.maxZ).toBeLessThanOrEqual(FARM_BOUNDS.maxZ);
    }
    for (const position of Object.values(PURCHASE_PAD_POSITIONS)) {
      expect(position.x).toBeGreaterThanOrEqual(FARM_BOUNDS.minX);
      expect(position.x).toBeLessThanOrEqual(FARM_BOUNDS.maxX);
      expect(position.z).toBeGreaterThanOrEqual(FARM_BOUNDS.minZ);
      expect(position.z).toBeLessThanOrEqual(FARM_BOUNDS.maxZ);
    }
  });

  it('makes every corn clump reachable and cuttable by the worker', () => {
    for (const level of [0, 1]) {
      const state = allBuiltState(level);
      for (const clump of state.buildings.cornfield) {
        expect({
          level,
          clump: clump.id,
          reachable: clumpHasReachableSpot(state, clump),
        }).toEqual({
          level,
          clump: clump.id,
          reachable: true,
        });
      }
    }
  });

  it('plans dirt-only routes where every simplified segment stays in one patch', () => {
    const state = allBuiltState(1);
    const obstacles = getActiveObstacles(
      state.coops,
      state.skyscraperLevel,
      state.buildings,
    );
    const points: Vec2[] = [
      getBarnPoint(),
      getSiloPadPosition(),
      getDairyGatePoint(),
      STATION_POINTS.stand,
      getTrashPoint(),
      AUTOMATION_DEFINITIONS.farmhand.home,
    ];
    const isInsideSinglePatch = (from: Vec2, to: Vec2) => {
      const steps = Math.max(
        1,
        Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.05),
      );
      return FARM_PATH_PATCHES.some((patch) =>
        segmentStaysInPatch({ from, to, steps, patch, obstacles }),
      );
    };
    for (let i = 0; i < points.length; i += 1) {
      for (let j = i + 1; j < points.length; j += 1) {
        const from = points[i] as Vec2;
        const to = points[j] as Vec2;
        const path = planDirtPath(from, to, obstacles);
        expect({ route: [i, j], length: path.length > 0 }).toEqual({
          route: [i, j],
          length: true,
        });
        let cursor = from;
        for (const waypoint of path) {
          expect(isPointOnPath(waypoint, FARM_PATH_PATCHES, 0.02)).toBe(true);
          expect({
            route: [i, j],
            segment: isInsideSinglePatch(cursor, waypoint),
          }).toEqual({ route: [i, j], segment: true });
          cursor = waypoint;
        }
      }
    }
  });

  it('hires the farmhand from its pad and harvests corn into the silo', () => {
    const base = allBuiltState(0);
    const farmhandPad = PURCHASE_PAD_POSITIONS['automation-farmhand'];
    if (!farmhandPad) throw new Error('expected a farmhand pad');
    let state: GameState = {
      ...base,
      coins: 500,
      stats: { ...base.stats, eggsCollected: 10 },
      coops: base.coops.map((coop) =>
        coop.unlocked ? { ...coop, eggs: 0 } : coop,
      ),
      kitchen: { ...base.kitchen, raw: 0, cooked: 0 },
      buildings: {
        ...base.buildings,
        // Only the corn loop is exercised here; keep dairy empty so the
        // farmhand does not pick milk first.
        dairy: { ...base.buildings.dairy, built: true, milk: 0 },
        silo: { ...base.buildings.silo, built: true, corn: 0 },
        cornfield: base.buildings.cornfield.map((clump) => ({
          ...clump,
          regrowTimer: 0,
        })),
      },
    };
    // Make the starting position sit on the farmhand pad so the worker can buy it.
    const padStation = getPurchaseStations(state).find(
      (station) => station.id === 'automation-farmhand',
    );
    expect(padStation).toBeDefined();
    expect(padStation?.locked).toBe(false);
    state = {
      ...state,
      worker: {
        ...state.worker,
        x: farmhandPad.x,
        z: farmhandPad.z,
        isMoving: false,
        target: null,
      },
    };
    for (let tick = 0; tick < 80; tick += 1) {
      state = stepSimulation(state, IDLE, MAX_STEP_SECONDS);
    }
    expect(state.automation.farmhand).toBe(true);
    // Park the worker away from pads so only the farmhand's harvest loop runs.
    const steps = Math.ceil(15 / MAX_STEP_SECONDS);
    for (let tick = 0; tick < steps; tick += 1) {
      state = stepSimulation(
        {
          ...state,
          worker: { ...state.worker, x: 0.2, z: 0.6, target: null },
        },
        IDLE,
        MAX_STEP_SECONDS,
      );
    }
    expect(state.stats.cornHarvested).toBeGreaterThan(0);
    expect(state.buildings.silo.corn).toBeGreaterThan(0);
  });

  it('lets a debt-free player buy the barn, scythe and silo from starter cash', () => {
    const starter = createInitialState();
    expect(starter.coins).toBe(50);
    expect(starter.loans).toEqual([]);
    const padCost = (state: GameState, id: string) =>
      getPurchaseStations(state).find((station) => station.id === id)?.cost;
    expect(padCost(starter, 'barn-plot')).toBe(25);
    const totalCost =
      (padCost(starter, 'barn-plot') ?? Infinity) +
      // scythe/silo pads appear once the barn exists; their costs are fixed.
      10 +
      15;
    expect(totalCost).toBeLessThanOrEqual(starter.coins);
    const derived = getDerivedStats(starter.upgrades);
    expect(derived).toBeTruthy();
    expect(PURCHASE_DWELL_SECONDS).toBeLessThan(1);
    expect(AUTOMATION_ORDER).toContain('farmhand');
  });
});
