import { getSiloPadPosition } from '#/game/derived-stats';
import {
  COOP_HOUSE_COLLIDER,
  COOP_WORLD_BOUNDS,
  FARM_BOUNDS,
  FARM_LAYOUT,
  getBarnPoint,
  getDairyGatePoint,
  getTrashPoint,
  STATION_POINTS,
} from '#/game/layout/positions';
import { AUTOMATION_DEFINITIONS, AUTOMATION_ORDER } from '#/game/progression';
import { PAD_TILES, TILE_PLACEMENTS } from '.';
import {
  FARM_PATH_PATCHES,
  isPointOnPath,
  planDirtPath,
} from './layout/path-network';
import {
  getActiveObstacles,
  resolveWorkerPositionForState,
} from './sim/collision';
import { createInitialState } from './sim/simulation';
import {
  getPurchaseStations,
  isPointInStation,
  PURCHASE_PAD_POSITIONS,
} from './stations/index';
import type { GameState, Vec2 } from './types';

function allBuiltState(dataCenterLevel = 0): GameState {
  const state = createInitialState();
  return {
    ...state,
    dataCenterLevel,
    buildings: {
      ...state.buildings,
      barnBuilt: true,
      scythe: true,
      bakery: true,
      silo: { ...state.buildings.silo, built: true, level: 2, wheat: 20 },
      dairy: { ...state.buildings.dairy, built: true, cows: 1, milk: 4 },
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

/** True when every sampled point of a straight leg is on dirt and clear. */
function isLegOnDirt(
  from: Vec2,
  to: Vec2,
  obstacles: ReturnType<typeof getActiveObstacles>,
): boolean {
  const steps = Math.max(
    1,
    Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.05),
  );
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = from.x + (to.x - from.x) * t;
    const z = from.z + (to.z - from.z) * t;
    if (!isPointOnPath({ x, z }, FARM_PATH_PATCHES, 0.02)) {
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

/** Plans one route and asserts its waypoints and legs all stay on dirt. */
function expectPlannedRouteOnDirt(
  from: Vec2,
  to: Vec2,
  obstacles: ReturnType<typeof getActiveObstacles>,
  route: [number, number],
): void {
  const path = planDirtPath(from, to, obstacles);
  expect({ route, length: path.length > 0 }).toEqual({ route, length: true });
  for (const waypoint of path) {
    expect(isPointOnPath(waypoint, FARM_PATH_PATCHES, 0.02)).toBe(true);
  }
  for (const [index, waypoint] of path.entries()) {
    const previous = path[index - 1];
    if (!previous) continue;
    expect({
      route,
      segment: isLegOnDirt(previous, waypoint, obstacles),
    }).toEqual({ route, segment: true });
  }
}

type Obstacle = ReturnType<typeof getActiveObstacles>[number];

/** Pairs that legitimately share space on the authored map. */
function isAllowedOverlap(a: Obstacle, b: Obstacle): boolean {
  const ids = [a.id, b.id];
  // Yard fences run behind the building they enclose (the kitchen's fence sits
  // under the barn footprint, which already blocks that span).
  if (ids.some((id) => id.startsWith('cattle-fence-') || id === 'kitchen')) {
    return true;
  }
  // The 5.14-wide data-center mesh centred on its 5x5 plot spills 0.07 into the
  // bushes strip directly below it; both are static decor.
  return ids.includes('data-center') && ids.includes('bushes');
}

function boxesOverlap(a: Obstacle, b: Obstacle): boolean {
  return (
    a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ
  );
}

function findOverlappingPairs(
  obstacles: readonly Obstacle[],
): { pair: string[]; overlaps: boolean }[] {
  const found: { pair: string[]; overlaps: boolean }[] = [];
  for (const [i, a] of obstacles.entries()) {
    for (const [j, b] of obstacles.entries()) {
      if (j <= i || isAllowedOverlap(a, b)) {
        continue;
      }
      if (boxesOverlap(a, b)) {
        found.push({ pair: [a.id, b.id], overlaps: true });
      }
    }
  }
  return found;
}

describe('egg tower map layout', () => {
  it('ships a single chicken area whose 8×6 yard is walkable around the raised house', () => {
    const base = createInitialState();
    const state = {
      ...base,
      buildings: { ...base.buildings, chickenArea: true },
      coops: base.coops.map((entry) => ({ ...entry, unlocked: true })),
    };
    expect(state.coops).toHaveLength(1);
    expect(FARM_LAYOUT.coops).toHaveLength(1);
    expect(COOP_WORLD_BOUNDS).toHaveLength(1);
    const coop = state.coops[0];
    const yard = COOP_WORLD_BOUNDS[0];
    if (!coop || !yard) throw new Error('expected a single coop');
    expect(yard.maxX - yard.minX).toBe(8);
    expect(yard.maxZ - yard.minZ).toBe(6);
    // The fenced yard's corners stay walkable while the 3×3 hen house blocks.
    for (const corner of [
      { x: yard.minX + 4.6, z: yard.minZ + 0.6 },
      { x: yard.maxX - 0.6, z: yard.maxZ - 0.6 },
      { x: yard.minX + 4.6, z: yard.maxZ - 0.6 },
    ]) {
      expect(workerCanOccupy(state, corner)).toBe(true);
    }
    expect(
      workerCanOccupy(state, { x: yard.minX + 1.5, z: yard.minZ + 1.5 }),
    ).toBe(false);
    // The coop's single obstacle uses the exact house box, not the whole yard.
    const coopObstacle = getActiveObstacles(state.coops).find((obstacle) =>
      obstacle.id.startsWith('coop-'),
    );
    if (!coopObstacle) throw new Error('expected a coop obstacle');
    expect(coopObstacle.minX).toBeCloseTo(COOP_HOUSE_COLLIDER.minX, 5);
    expect(coopObstacle.maxX).toBeCloseTo(COOP_HOUSE_COLLIDER.maxX, 5);
    expect(coopObstacle.minZ).toBeCloseTo(COOP_HOUSE_COLLIDER.minZ, 5);
    expect(coopObstacle.maxZ).toBeCloseTo(COOP_HOUSE_COLLIDER.maxZ, 5);
  });

  it('places every new special pad on walkable ground', () => {
    const state = allBuiltState(0);
    for (const [id, tile] of Object.entries(PAD_TILES)) {
      if (
        id === 'marketing' ||
        id === 'dairy-cow' ||
        id === 'upgrade-dairy' ||
        id.startsWith('lamp-')
      ) {
        const point = { x: tile.tx + 0.5, z: tile.tz + 0.5 };
        expect({ id, walkable: workerCanOccupy(state, point) }).toEqual({
          id,
          walkable: true,
        });
      }
    }
  });

  it('keeps every purchase pad on walkable ground at every data-center level', () => {
    const base = createInitialState();
    const allBuilt: GameState = {
      ...base,
      buildings: {
        ...base.buildings,
        barnBuilt: true,
        bakery: true,
        scythe: true,
        silo: { ...base.buildings.silo, built: true, wheat: 20 },
        dairy: { ...base.buildings.dairy, built: true, milk: 4 },
      },
    };
    for (let level = 0; level <= 5; level += 1) {
      const state = { ...allBuilt, dataCenterLevel: level };
      for (const station of getPurchaseStations(state)) {
        expect({
          level,
          station: station.id,
          reachable: isStationReachable(state, station),
        }).toEqual({ level, station: station.id, reachable: true });
      }
    }
  });

  it('places every building-plot footprint on authored tile rectangles', () => {
    const base = createInitialState();
    const unbuilt: GameState = {
      ...base,
      buildings: {
        ...base.buildings,
        barnBuilt: true,
        scythe: true,
        // Keep the plots unbuilt so all plot stations are offered.
        bakery: false,
        coldCellar: false,
        wellBuilt: false,
        dogHouseBuilt: false,
        pierBuilt: false,
        dairy: { ...base.buildings.dairy, built: false },
      },
    };
    const plotIds = [
      'chicken-area',
      'cattle-area',
      'bakery',
      'cold-cellar',
      'data-center',
      'well-irrigation',
      'dog-house',
      'pier',
    ];
    const stations = getPurchaseStations(unbuilt);
    for (const id of plotIds) {
      const station = stations.find((entry) => entry.id === id);
      if (!station) throw new Error(`missing plot station ${id}`);
      expect(station.width).toBeGreaterThan(0);
      expect(station.depth).toBeGreaterThan(0);
      // The centre sits inside the farm bounds and the footprint corners match
      // the authored rect edges.
      expect(station.x - (station.width ?? 0) / 2).toBeGreaterThanOrEqual(
        FARM_BOUNDS.minX,
      );
      expect(station.x + (station.width ?? 0) / 2).toBeLessThanOrEqual(
        FARM_BOUNDS.maxX,
      );
    }
    // The cattle plot covers the fenced yard, not the milk-storage pad tile.
    const cattle = stations.find((entry) => entry.id === 'cattle-area');
    expect(cattle).toMatchObject({
      x: -10.5,
      z: 8,
      width: TILE_PLACEMENTS.cattleArea.tw,
      depth: TILE_PLACEMENTS.cattleArea.td,
    });
    // The cold cellar covers its whole 1×2 rect rather than the top tile only.
    const cellar = stations.find((entry) => entry.id === 'cold-cellar');
    expect(cellar).toMatchObject({
      x: -0.5,
      z: 4,
      width: TILE_PLACEMENTS.coldCellar.tw,
      depth: TILE_PLACEMENTS.coldCellar.td,
    });
  });

  it('never overlaps active obstacle footprints', () => {
    const state = allBuiltState(5);
    const obstacles = getActiveObstacles(
      state.coops,
      state.dataCenterLevel,
      state.buildings,
    );
    expect(findOverlappingPairs(obstacles)).toEqual([]);
  });

  it('keeps all buildings and pads inside the farm bounds', () => {
    const state = allBuiltState(1);
    const obstacles = getActiveObstacles(
      state.coops,
      state.dataCenterLevel,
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

  it('makes every wheat clump reachable and cuttable by the worker', () => {
    for (const level of [0, 1]) {
      const state = allBuiltState(level);
      for (const clump of state.buildings.wheatField) {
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

  it('plans dirt-only routes whose waypoints all lie on authored dirt', () => {
    const state = allBuiltState(1);
    const obstacles = getActiveObstacles(
      state.coops,
      state.dataCenterLevel,
      state.buildings,
    );
    const points: Vec2[] = [
      getBarnPoint(),
      getSiloPadPosition(),
      getDairyGatePoint(),
      STATION_POINTS.stand,
      getTrashPoint(),
      AUTOMATION_DEFINITIONS.harvester.home,
    ];
    for (const [i, from] of points.entries()) {
      for (const [j, to] of points.entries()) {
        if (j <= i) continue;
        expectPlannedRouteOnDirt(from, to, obstacles, [i, j]);
      }
    }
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
    expect(AUTOMATION_ORDER).not.toContain('farmhand');
    expect(AUTOMATION_ORDER).not.toContain('harvester');
    expect(AUTOMATION_ORDER).toContain('feeder');
    expect(AUTOMATION_ORDER).toContain('cat');
  });
});
