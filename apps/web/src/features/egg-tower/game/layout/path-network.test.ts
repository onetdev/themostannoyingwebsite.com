import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  FARM_LAYOUT,
  getBarnPoint,
  getBarnSiloPoint,
  getCoopFrontPoint,
  getDairyGatePoint,
  getTrashPoint,
  getWheatFieldActionPoint,
  STATION_POINTS,
  WEASEL_FIRST_INTERVAL,
} from '..';
import { getDerivedStats, MAX_STEP_SECONDS } from '../config';
import { getActiveObstacles } from '../sim/collision';
import { createInitialState, stepSimulation } from '../sim/simulation';
import { IDLE_INPUT as IDLE, place, stepMany, withBarn } from '../test-helpers';
import type { GameState, Vec2 } from '../types';
import {
  arePathsConnected,
  FARM_PATH_PATCHES,
  isPointOnPath,
  planDirtPath,
} from './path-network';

function withBarnBuilt(state: GameState): GameState {
  const barn = withBarn(state, 5);
  return {
    ...barn,
    buildings: {
      ...barn.buildings,
      scythe: true,
      dairy: { ...barn.buildings.dairy, built: true },
    },
  };
}

/** Distance from a point to the closest authored dirt rectangle. */
function distanceToDirt(point: Vec2): number {
  let best = Number.POSITIVE_INFINITY;
  for (const patch of FARM_PATH_PATCHES) {
    const dx = Math.max(Math.abs(point.x - patch.x) - patch.width / 2, 0);
    const dz = Math.max(Math.abs(point.z - patch.z) - patch.depth / 2, 0);
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

/** Samples a straight leg and asserts each sample is on dirt and clear. */
function expectLegOnDirt(
  from: Vec2,
  to: Vec2,
  obstacles: ReturnType<typeof getActiveObstacles>,
): void {
  const steps = Math.max(
    1,
    Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.12),
  );
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const sample = {
      x: from.x + (to.x - from.x) * t,
      z: from.z + (to.z - from.z) * t,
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
}

/** Asserts every waypoint and every leg of a planned route stays on dirt. */
function expectRouteOnDirt(
  path: readonly Vec2[],
  obstacles: ReturnType<typeof getActiveObstacles>,
): void {
  for (const [index, waypoint] of path.entries()) {
    expect(isPointOnPath(waypoint, FARM_PATH_PATCHES, 0.02)).toBe(true);
    const previous = path[index - 1];
    if (previous) {
      expectLegOnDirt(previous, waypoint, obstacles);
    }
  }
}

describe('farm dirt path network', () => {
  it('connects every patch into one network and serves every service point from dirt', () => {
    expect(arePathsConnected(FARM_PATH_PATCHES)).toBe(true);
    const points: Vec2[] = [
      STATION_POINTS.kitchen,
      STATION_POINTS.stand,
      getTrashPoint(),
      getCoopFrontPoint(FARM_LAYOUT.coops[0] as Vec2),
      getBarnSiloPoint(),
      getDairyGatePoint(),
      getWheatFieldActionPoint(),
      getBarnPoint(),
    ];
    for (const id of AUTOMATION_ORDER) {
      points.push(AUTOMATION_DEFINITIONS[id].home);
    }
    for (const point of points) {
      // Service points sit beside the dirt; a dirt-only route must exist.
      expect(distanceToDirt(point)).toBeLessThanOrEqual(3.0);
      expect(
        planDirtPath(FARM_LAYOUT.playerSpawn, point).length,
      ).toBeGreaterThan(0);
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
      [getWheatFieldActionPoint(), STATION_POINTS.stand],
    ];
    for (const [from, to] of routes) {
      const path = planDirtPath(from, to, obstacles);
      expect(path.length).toBeGreaterThan(0);
      expectRouteOnDirt(path, obstacles);
    }
  });

  it('keeps hired employees near the dirt network and stationary when idle', () => {
    const fresh = withBarnBuilt(createInitialState());
    const state: GameState = {
      ...fresh,
      nextWeaselTimer: WEASEL_FIRST_INTERVAL,
      automation: {
        autoCollector: true,
        autoCook: true,
        marketRunner: true,
        autoTrash: false,
        feeder: false,
        cat: false,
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
    // Farthest any immediate service point sits from the authored dirt.
    const maxGap = Math.max(
      distanceToDirt(getTrashPoint()),
      distanceToDirt(getCoopFrontPoint(FARM_LAYOUT.coops[0] as Vec2)),
    );
    // The human helpers stay on the dirt network; the harvester is a field
    // machine and may drive off-dirt to reach the wheat rows.
    const dirtOnlyRoles = AUTOMATION_ORDER.filter((id) => id !== 'cat');
    for (let tick = 0; tick < 160; tick += 1) {
      current = stepSimulation(current, IDLE, MAX_STEP_SECONDS);
      for (const id of dirtOnlyRoles) {
        const employee =
          current.employees[id as keyof typeof current.employees];
        // Routes only ever touch dirt cells, so an employee is on dirt or on
        // the short hop between its home and the nearest dirt cell.
        for (const waypoint of employee.path) {
          expect(isPointOnPath(waypoint, FARM_PATH_PATCHES, 0.02)).toBe(true);
        }
        expect(distanceToDirt(employee)).toBeLessThanOrEqual(maxGap + 0.05);
      }
    }
  });

  it('does not walk idle employees around', () => {
    const fresh = withBarnBuilt(createInitialState());
    const state: GameState = {
      ...fresh,
      automation: { ...fresh.automation, autoCollector: true },
      nextWeaselTimer: WEASEL_FIRST_INTERVAL,
      coops: fresh.coops.map((coop) => ({ ...coop, eggs: 0 })),
      buildings: {
        ...fresh.buildings,
        scythe: false,
        silo: { ...fresh.buildings.silo, wheat: 0 },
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
  });
});
