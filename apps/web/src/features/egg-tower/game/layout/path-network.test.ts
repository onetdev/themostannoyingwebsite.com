import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  FARM_LAYOUT,
  getBarnPoint,
  getBarnSiloPoint,
  getCoopFrontPoint,
  getCornFieldActionPoint,
  getDairyGatePoint,
  getTrashPoint,
  STATION_POINTS,
  WEASEL_FIRST_INTERVAL,
} from '..';
import { getDerivedStats, MAX_STEP_SECONDS } from '../config';
import { getActiveObstacles } from '../sim/collision';
import { createInitialState, stepSimulation } from '../sim/simulation';
import type { GameState, Vec2 } from '../types';
import {
  arePathsConnected,
  FARM_PATH_PATCHES,
  isPointOnPath,
  planDirtPath,
} from './path-network';

const IDLE = { move: { x: 0, z: 0 } };

function withBarnBuilt(state: GameState): GameState {
  return {
    ...state,
    buildings: {
      ...state.buildings,
      barnBuilt: true,
      scythe: true,
      silo: { ...state.buildings.silo, built: true, corn: 5 },
      dairy: { ...state.buildings.dairy, built: true },
    },
  };
}

function stepMany(state: GameState, seconds: number): GameState {
  const steps = Math.ceil(seconds / MAX_STEP_SECONDS);
  let current = state;
  for (let i = 0; i < steps; i += 1) {
    current = stepSimulation(current, IDLE, seconds / steps);
  }
  return current;
}

function place(state: GameState, point: Vec2): GameState {
  return { ...state, worker: { ...state.worker, x: point.x, z: point.z } };
}

describe('farm dirt path network', () => {
  it('connects every patch into one network and covers all service points', () => {
    expect(arePathsConnected(FARM_PATH_PATCHES)).toBe(true);
    const points: Vec2[] = [
      STATION_POINTS.kitchen,
      STATION_POINTS.stand,
      getTrashPoint(),
      getCoopFrontPoint(FARM_LAYOUT.coops[0] as Vec2),
      getCoopFrontPoint(FARM_LAYOUT.coops[1] as Vec2),
      getCoopFrontPoint(FARM_LAYOUT.coops[2] as Vec2),
      getBarnSiloPoint(),
      getDairyGatePoint(),
      getCornFieldActionPoint(),
      getBarnPoint(),
    ];
    for (const id of AUTOMATION_ORDER) {
      points.push(AUTOMATION_DEFINITIONS[id].home);
    }
    for (const point of points) {
      expect(isPointOnPath(point, FARM_PATH_PATCHES, 0)).toBe(true);
    }
  });

  it('plans routes that stay on dirt and avoid active obstacles', () => {
    const state = createInitialState();
    const obstacles = getActiveObstacles(
      state.coops,
      state.dataCenterLevel,
      state.buildings,
    );
    const routes: [Vec2, Vec2][] = [
      [getTrashPoint(), STATION_POINTS.kitchen],
      [getCoopFrontPoint(FARM_LAYOUT.coops[0] as Vec2), getBarnPoint()],
      [getBarnSiloPoint(), getDairyGatePoint()],
      [getCornFieldActionPoint(), STATION_POINTS.stand],
    ];
    for (const [from, to] of routes) {
      const path = planDirtPath(from, to, obstacles);
      expect(path.length).toBeGreaterThan(0);
      let cursor = from;
      for (const waypoint of path) {
        const steps = Math.max(
          1,
          Math.ceil(
            Math.hypot(waypoint.x - cursor.x, waypoint.z - cursor.z) / 0.12,
          ),
        );
        for (let i = 0; i <= steps; i += 1) {
          const t = i / steps;
          const sample = {
            x: cursor.x + (waypoint.x - cursor.x) * t,
            z: cursor.z + (waypoint.z - cursor.z) * t,
          };
          expect(isPointOnPath(sample, FARM_PATH_PATCHES, 0.02)).toBe(true);
          for (const obstacle of obstacles) {
            const inside =
              sample.x > obstacle.minX &&
              sample.x < obstacle.maxX &&
              sample.z > obstacle.minZ &&
              sample.z < obstacle.maxZ;
            expect(inside).toBe(false);
          }
        }
        cursor = waypoint;
      }
    }
  });

  it('keeps hired employees on dirt and stationary when idle', () => {
    const fresh = withBarnBuilt(createInitialState());
    const state: GameState = {
      ...fresh,
      nextWeaselTimer: WEASEL_FIRST_INTERVAL,
      automation: {
        autoCollector: true,
        autoCook: true,
        marketRunner: true,
        autoTrash: true,
        farmhand: true,
        harvester: true,
      },
      coops: fresh.coops.map((coop) =>
        coop.unlocked ? { ...coop, eggs: 2, rotten: 1 } : { ...coop },
      ),
      kitchen: { ...fresh.kitchen, raw: 1, cooked: 1 },
    };
    let current = place(state, { x: 0.6, z: 0 });
    const derived = getDerivedStats(current.upgrades);
    expect(derived.employeeSpeed).toBeGreaterThan(0);
    for (let tick = 0; tick < 160; tick += 1) {
      current = stepSimulation(current, IDLE, MAX_STEP_SECONDS);
      for (const id of AUTOMATION_ORDER) {
        const employee = current.employees[id];
        expect(isPointOnPath(employee, FARM_PATH_PATCHES, 0.03)).toBe(true);
      }
    }
  });

  it('does not walk idle employees around', () => {
    const fresh = withBarnBuilt(createInitialState());
    const state: GameState = {
      ...fresh,
      automation: { ...fresh.automation, autoCollector: true, farmhand: true },
      nextWeaselTimer: WEASEL_FIRST_INTERVAL,
      coops: fresh.coops.map((coop) => ({ ...coop, eggs: 0 })),
      buildings: {
        ...fresh.buildings,
        scythe: false,
        silo: { ...fresh.buildings.silo, corn: 0 },
      },
    };
    const start = place(state, { x: 0.6, z: 0 });
    const after = stepMany(start, 3);
    expect(after.employees.autoCollector.x).toBe(
      state.employees.autoCollector.x,
    );
    expect(after.employees.autoCollector.z).toBe(
      state.employees.autoCollector.z,
    );
    expect(after.employees.autoCollector.path).toEqual([]);
    expect(after.employees.farmhand.path).toEqual([]);
  });
});
