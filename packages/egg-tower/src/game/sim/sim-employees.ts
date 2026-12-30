import { buildingsConfig, productionConfig, simulationConfig } from '#/config';
import {
  clampWorkerToFarmBounds,
  getCoopEggCapacityForBuildings,
  getDairyCapacity,
  getDerivedStats,
  getEmployeeCarryCapacity,
  getSiloCapacity,
} from '#/game/derived-stats';
import {
  FARM_PATH_PATCHES,
  isPointOnPath,
  planDirtPath,
} from '#/game/layout/path-network';
import {
  FARM_BOUNDS,
  getBarnPoint,
  getBarnSiloPoint,
  getTrashPoint,
  STATION_POINTS,
} from '#/game/layout/positions';
import { buildNavGrid, NAV_WALK, planPath as planNavPath } from '#/game/nav';
import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
} from '#/game/progression';
import { nextRandomBetween, nextRandomValue } from '#/game/rng';
import type {
  EmployeeGoal,
  EmployeeId,
  EmployeeState,
  GameState,
  SimulationEvent,
  Vec2,
} from '#/game/types';
import { buildSurfaceMap } from '#/game/world';
import { getActiveObstacles } from './collision';
import { stepCat } from './employees/cat';
import { stepCollector } from './employees/collector';
import { stepCook } from './employees/cook';
import { stepFeeder } from './employees/feeder';
import { stepHarvester } from './employees/harvester';
import { stepMilkHand } from './employees/milk-hand';
import { stepRunner } from './employees/runner';
import { stepShopkeeper } from './employees/shopkeeper';
import { stepTrashCollector } from './employees/trash';
import { ageCarriedEggs } from './rot';
import { transitionEmployeeGoal } from './state-machine/employee-goal';

function createEmployeeState(id: AutomationId): EmployeeState {
  const { home } = AUTOMATION_DEFINITIONS[id];
  return {
    id,
    x: home.x,
    z: home.z,
    facing: 0,
    goal: 'idle',
    targetCoop: 0,
    rottenSource: null,
    destination: null,
    path: [],
    carriedRaw: 0,
    carriedCooked: 0,
    carriedRotten: 0,
    carriedRotTimer: 0,
    carriedWheat: 0,
    carriedMilk: 0,
    carriedSpecialty: [],
    wheatTarget: -1,
    timer: 0,
    routeRetryTimer: 0,
    stuckTimer: 0,
    stuckX: home.x,
    stuckZ: home.z,
    roaming: false,
    wandering: false,
    fleeTimer: 0,
  };
}

export function createEmployees(): Record<AutomationId, EmployeeState> {
  return {
    autoCollector: createEmployeeState('autoCollector'),
    autoCook: createEmployeeState('autoCook'),
    marketRunner: createEmployeeState('marketRunner'),
    autoTrash: createEmployeeState('autoTrash'),
    feeder: createEmployeeState('feeder'),
    cat: createEmployeeState('cat'),
    milkHand: createEmployeeState('milkHand'),
    shopkeeper: createEmployeeState('shopkeeper'),
    harvester: createEmployeeState('harvester'),
  };
}

function resetEmployee(employee: EmployeeState): EmployeeState {
  return createEmployeeState(employee.id);
}

function specialtyCarriedTotal(employee: EmployeeState): number {
  return employee.carriedSpecialty.reduce(
    (total, item) => total + item.count,
    0,
  );
}

export function employeeCarriedTotal(employee: EmployeeState): number {
  return (
    employee.carriedRaw +
    employee.carriedCooked +
    employee.carriedRotten +
    employee.carriedWheat +
    employee.carriedMilk +
    specialtyCarriedTotal(employee)
  );
}

function returnWheatToSilo(
  buildings: GameState['buildings'],
  employee: EmployeeState,
): { buildings: GameState['buildings']; goodsTrashed: number } {
  const carry = Math.floor(employee.carriedWheat);
  if (carry <= 0) {
    return { buildings, goodsTrashed: 0 };
  }
  const room = Math.max(
    0,
    Math.floor(getSiloCapacity(buildings.silo.level) - buildings.silo.wheat),
  );
  const returned = Math.min(room, carry);
  return {
    buildings: {
      ...buildings,
      silo: { ...buildings.silo, wheat: buildings.silo.wheat + returned },
    },
    // Wheat is a non-egg good; overflow beyond the silo is discarded.
    goodsTrashed: carry - returned,
  };
}

function returnMilkToDairy(
  buildings: GameState['buildings'],
  employee: EmployeeState,
): { buildings: GameState['buildings']; goodsTrashed: number } {
  const carry = Math.floor(employee.carriedMilk);
  if (carry <= 0) {
    return { buildings, goodsTrashed: 0 };
  }
  const room = Math.max(
    0,
    Math.floor(getDairyCapacity(buildings.dairy.level) - buildings.dairy.milk),
  );
  const returned = Math.min(room, carry);
  return {
    buildings: {
      ...buildings,
      dairy: { ...buildings.dairy, milk: buildings.dairy.milk + returned },
    },
    // Milk is a specialty good; overflow beyond the dairy is discarded.
    goodsTrashed: carry - returned,
  };
}

function returnEggsToKitchen(
  kitchen: GameState['kitchen'],
  derived: ReturnType<typeof getDerivedStats>,
  employee: EmployeeState,
): { kitchen: GameState['kitchen']; eggsTrashed: number } {
  const raw = Math.floor(employee.carriedRaw);
  const cooked = Math.floor(employee.carriedCooked);
  const rawRoom = Math.max(
    0,
    Math.floor(derived.kitchenRawCapacity - kitchen.raw - kitchen.rawRotten),
  );
  const cookedRoom = Math.max(
    0,
    Math.floor(
      derived.kitchenCookedCapacity - kitchen.cooked - kitchen.cookedRotten,
    ),
  );
  const returnedRaw = Math.min(rawRoom, raw);
  const returnedCooked = Math.min(cookedRoom, cooked);
  return {
    kitchen: {
      ...kitchen,
      raw: kitchen.raw + returnedRaw,
      cooked: kitchen.cooked + returnedCooked,
    },
    eggsTrashed: raw - returnedRaw + (cooked - returnedCooked),
  };
}

function returnSpecialtyToKitchen(
  kitchen: GameState['kitchen'],
  carried: EmployeeState['carriedSpecialty'],
): { kitchen: GameState['kitchen']; goodsTrashed: number } {
  let nextKitchen = kitchen;
  let goodsTrashed = 0;
  for (const item of carried) {
    const count = Math.floor(item.count);
    if (count <= 0) {
      continue;
    }
    switch (item.product) {
      case 'bread': {
        const room = Math.max(
          0,
          Math.floor(
            productionConfig.breadCapacity -
              nextKitchen.bread -
              nextKitchen.breadRotten,
          ),
        );
        const returned = Math.min(room, count);
        nextKitchen = { ...nextKitchen, bread: nextKitchen.bread + returned };
        goodsTrashed += count - returned;
        break;
      }
      case 'milk': {
        const room = Math.max(
          0,
          Math.floor(
            buildingsConfig.dairy.productCapacity -
              nextKitchen.milk -
              nextKitchen.milkRotten,
          ),
        );
        const returned = Math.min(room, count);
        nextKitchen = { ...nextKitchen, milk: nextKitchen.milk + returned };
        goodsTrashed += count - returned;
        break;
      }
      case 'cheese': {
        const room = Math.max(
          0,
          Math.floor(
            buildingsConfig.dairy.productCapacity -
              nextKitchen.cheese -
              nextKitchen.cheeseRotten,
          ),
        );
        const returned = Math.min(room, count);
        nextKitchen = { ...nextKitchen, cheese: nextKitchen.cheese + returned };
        goodsTrashed += count - returned;
        break;
      }
      case 'butter': {
        const room = Math.max(
          0,
          Math.floor(
            buildingsConfig.dairy.productCapacity -
              nextKitchen.butter -
              nextKitchen.butterRotten,
          ),
        );
        const returned = Math.min(room, count);
        nextKitchen = { ...nextKitchen, butter: nextKitchen.butter + returned };
        goodsTrashed += count - returned;
        break;
      }
      case 'flour': {
        const room = Math.max(
          0,
          Math.floor(
            productionConfig.flourCapacity -
              nextKitchen.flour -
              nextKitchen.flourRotten,
          ),
        );
        const returned = Math.min(room, count);
        nextKitchen = { ...nextKitchen, flour: nextKitchen.flour + returned };
        goodsTrashed += count - returned;
        break;
      }
      default:
        goodsTrashed += count;
    }
  }
  return { kitchen: nextKitchen, goodsTrashed };
}

function returnEggsToCoop(
  coops: GameState['coops'],
  buildings: GameState['buildings'],
  employee: EmployeeState,
): { coops: GameState['coops']; eggsTrashed: number } {
  const total =
    Math.floor(employee.carriedRaw) + Math.floor(employee.carriedCooked);
  if (total <= 0) {
    return { coops, eggsTrashed: 0 };
  }
  const coopIndex = coops.findIndex((entry) => entry.unlocked);
  const coop = coopIndex >= 0 ? coops[coopIndex] : undefined;
  if (!coop) {
    return { coops, eggsTrashed: total };
  }
  const room = Math.max(
    0,
    Math.floor(
      getCoopEggCapacityForBuildings(buildings) - coop.eggs - coop.rotten,
    ),
  );
  const returned = Math.min(room, total);
  return {
    coops: coops.map((entry, index) =>
      index === coopIndex ? { ...entry, eggs: entry.eggs + returned } : entry,
    ),
    eggsTrashed: total - returned,
  };
}

/**
 * Roles that hold stock picked out of real farm storage. The Caretaker's
 * wheat load is symbolic (the silo is never debited), so returning it would
 * mint wheat; the cat never carries anything at all.
 */
const STOCK_CARRYING_ROLES: readonly AutomationId[] = [
  'autoCollector',
  'autoCook',
  'marketRunner',
  'autoTrash',
  'harvester',
  'milkHand',
];

function carriesRealStock(id: AutomationId): boolean {
  return STOCK_CARRYING_ROLES.includes(id);
}

/**
 * Fires a hired employee with no refund. Carried fresh eggs are returned to
 * their nearest source stock (any overflow is discarded), carried wheat/milk
 * goes back to the silo/dairy, carried specialty goods go back to the barn
 * kitchen within its capacities, and carried rotten goods go to the trash.
 * The harvester machine (upgrade-track owned) returns its real wheat load the
 * same way; the feeder and cat hold no real stock.
 */
export function fireEmployee(state: GameState, id: AutomationId): GameState {
  if (!state.automation[id]) {
    return state;
  }
  const employee = state.employees[id];
  let eggsTrashed = 0;
  let goodsTrashed = 0;
  let nextCoops = state.coops;
  let nextKitchen = state.kitchen;
  let nextBuildings = state.buildings;
  if (employee && carriesRealStock(id)) {
    eggsTrashed += Math.floor(employee.carriedRotten);
    const wheatResult = returnWheatToSilo(nextBuildings, employee);
    nextBuildings = wheatResult.buildings;
    goodsTrashed += wheatResult.goodsTrashed;
    const milkResult = returnMilkToDairy(nextBuildings, employee);
    nextBuildings = milkResult.buildings;
    goodsTrashed += milkResult.goodsTrashed;
    if (id === 'milkHand') {
      // Only milk is real stock for this role; fresh/rotten egg fields stay 0.
    } else if (id === 'autoCollector') {
      const coopResult = returnEggsToCoop(nextCoops, nextBuildings, employee);
      nextCoops = coopResult.coops;
      eggsTrashed += coopResult.eggsTrashed;
    } else {
      const derived = getDerivedStats(state.upgrades);
      const eggResult = returnEggsToKitchen(nextKitchen, derived, employee);
      nextKitchen = eggResult.kitchen;
      eggsTrashed += eggResult.eggsTrashed;
    }
    if (id === 'autoTrash') {
      // A trash collector's carried specialty entries are spoiled goods it
      // picked up from stock, so firing sends them to the trash.
      goodsTrashed += employee.carriedSpecialty.reduce(
        (total, item) => total + Math.max(0, Math.floor(item.count)),
        0,
      );
    } else {
      const specialtyResult = returnSpecialtyToKitchen(
        nextKitchen,
        employee.carriedSpecialty,
      );
      nextKitchen = specialtyResult.kitchen;
      goodsTrashed += specialtyResult.goodsTrashed;
    }
  }
  return {
    ...state,
    automation: { ...state.automation, [id]: false },
    employees: employee
      ? { ...state.employees, [id]: resetEmployee(employee) }
      : state.employees,
    coops: nextCoops,
    kitchen: nextKitchen,
    buildings: nextBuildings,
    stats: {
      ...state.stats,
      eggsTrashed: state.stats.eggsTrashed + eggsTrashed,
      goodsTrashed: state.stats.goodsTrashed + goodsTrashed,
    },
  };
}

function updateEmployeeCarryRot(
  employee: EmployeeState,
  dt: number,
  rotMultiplier = 1,
): number {
  return ageCarriedEggs(employee, dt, rotMultiplier);
}

export function employeeSpeed(state: GameState, id?: AutomationId): number {
  const base = getDerivedStats(state.upgrades).employeeSpeed;
  return id === 'harvester'
    ? base * simulationConfig.harvester.speedMultiplier
    : base;
}

/**
 * Every id the simulation steps: the hired roles plus the harvester machine,
 * which is driven by the `harvester` upgrade track rather than a hire pad.
 */
const SIMULATED_EMPLOYEE_ORDER: readonly AutomationId[] = [
  ...AUTOMATION_ORDER,
  'harvester',
];

/**
 * True when the role is on the farm right now. Hires follow their
 * `automation` lock; the harvester machine follows its `harvester` upgrade
 * track level only.
 */
export function isEmployeeActive(state: GameState, id: AutomationId): boolean {
  // The harvester is a machine owned by its upgrade track, never a hire pad.
  if (id === 'harvester') {
    return state.upgrades.harvester >= simulationConfig.harvester.minLevel;
  }
  return state.automation[id];
}

export function kitchenPoint(): Vec2 {
  return getBarnPoint();
}

export function trashPoint(): Vec2 {
  return getTrashPoint();
}

export function standPoint(): Vec2 {
  return STATION_POINTS.stand;
}

export function siloPoint(): Vec2 {
  return getBarnSiloPoint();
}

function activeObstacles(state: GameState) {
  return getActiveObstacles(
    state.coops,
    state.dataCenterLevel,
    state.buildings,
    state.truck,
    state.lamps,
  );
}

function planWalkableGridPath(from: Vec2, to: Vec2, state: GameState): Vec2[] {
  const grid = buildNavGrid(buildSurfaceMap(state.islandSeed), state);
  const planned = planNavPath(grid, from, to, {
    mask: NAV_WALK,
    clearance: simulationConfig.worker.radius,
  });
  return planned?.path ?? [];
}

function planPath(from: Vec2, to: Vec2, state: GameState): Vec2[] {
  const planned = planDirtPath(from, to, activeObstacles(state));
  if (planned.length === 0) {
    // No dirt route exists (e.g. an unlocked building blocks every spur):
    // wait in place rather than walking across grass.
    return [];
  }
  // Crew roam the walkable farm while idle, so they may start a work route
  // off the dirt. Walk on the walkable grid back to the dirt entry first, then
  // follow the dirt route so they never cut through buildings.
  if (isPointOnPath(from, FARM_PATH_PATCHES, 0)) {
    return planned;
  }
  const entry = planned[0];
  if (!entry) {
    return planned;
  }
  const returnRoute = planWalkableGridPath(from, entry, state);
  return returnRoute.length > 0 ? [...returnRoute, ...planned] : planned;
}

/**
 * Plans a route for the harvester, which is a tracked field machine: unlike
 * the human helpers it may drive off the dirt network to reach the wheat
 * rows, routing around the same building/fence obstacles the player avoids.
 */
function planHarvesterPath(from: Vec2, to: Vec2, state: GameState): Vec2[] {
  // The harvester is a field machine: it must reach the clump itself (wheat
  // rows are off the dirt network), so route on the full walkable grid rather
  // than snapping to the nearest dirt cell.
  return planWalkableGridPath(from, to, state);
}

/**
 * Plans a route over the whole walkable farm. The decorative cat roams the
 * grass like the player instead of sticking to the dirt strips.
 */
function planWalkablePath(from: Vec2, to: Vec2, state: GameState): Vec2[] {
  return planWalkableGridPath(from, to, state);
}

function planRoute(from: Vec2, to: Vec2, state: GameState, id: EmployeeId) {
  if (id === 'harvester') {
    return planHarvesterPath(from, to, state);
  }
  if (id === 'cat') {
    return planWalkablePath(from, to, state);
  }
  return planPath(from, to, state);
}

/** Walkable-grid route used by the idle roam legs and the cat. */
export function planWalkableRoute(
  from: Vec2,
  to: Vec2,
  state: GameState,
): Vec2[] {
  return planWalkableGridPath(from, to, state);
}

/**
 * Plans a route to `target`. Returns false when no route exists or when a
 * previous failure is still on retry cooldown; an unreachable target leaves
 * the employee unrouted and sets the cooldown so callers stop running A* every
 * tick. Only a recorded destination counts as an arrival in `hasReached`.
 */
export function setDestination(
  employee: EmployeeState,
  target: Vec2,
  state: GameState,
): boolean {
  // Already at the destination: no detour. The dirt grid snaps to cell
  // centers, so planning from a point onto itself can yield a tiny loop that
  // makes an idle employee step away and back every frame.
  if (
    Math.hypot(employee.x - target.x, employee.z - target.z) <=
    simulationConfig.employees.arriveDistance
  ) {
    employee.path = [];
    employee.destination = { x: target.x, z: target.z };
    employee.routeRetryTimer = 0;
    return true;
  }
  if (employee.routeRetryTimer > 0) {
    employee.path = [];
    employee.destination = null;
    return false;
  }
  // A work route replaces any idle roam leg.
  employee.roaming = false;
  employee.wandering = false;
  const planned = planRoute(
    { x: employee.x, z: employee.z },
    target,
    state,
    employee.id,
  );
  employee.path = planned;
  employee.destination =
    planned.length > 0 ? { x: target.x, z: target.z } : null;
  if (planned.length === 0) {
    employee.routeRetryTimer = simulationConfig.employees.routeRetrySeconds;
    return false;
  }
  employee.routeRetryTimer = 0;
  employee.stuckTimer = 0;
  employee.stuckX = employee.x;
  employee.stuckZ = employee.z;
  return true;
}

export type ApproachStatus = 'arrived' | 'moving' | 'blocked';

/**
 * Advances an employee toward `target` along the planned route. Plans a route
 * when the target changed, respects the unreachable-target retry cooldown,
 * and reports `blocked` when no route is currently available.
 */
export function approachPoint(
  state: GameState,
  employee: EmployeeState,
  target: Vec2,
  dt: number,
): ApproachStatus {
  const tolerance = simulationConfig.employees.arriveDistance;
  if (hasReached(employee, target, tolerance)) {
    return 'arrived';
  }
  if (!isHeadingTo(employee, target)) {
    if (employee.routeRetryTimer > 0) {
      return 'blocked';
    }
    if (!setDestination(employee, target, state)) {
      return 'blocked';
    }
  }
  if (employee.path.length === 0) {
    return hasReached(employee, target, tolerance) ? 'arrived' : 'blocked';
  }
  moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
  return 'moving';
}

export function setEmployeeGoal(
  employee: EmployeeState,
  goal: EmployeeGoal,
): void {
  employee.goal = transitionEmployeeGoal(employee.id, employee.goal, goal);
  if (employee.goal !== 'idle') {
    // Real work takes over: cancel any idle roam leg in progress.
    employee.roaming = false;
    employee.wandering = false;
  }
}

export function idle(employee: EmployeeState): void {
  // Idle crew pause and then slowly roam the walkable farm (`stepIdleWander`).
  // A role that checks for work every tick calls this repeatedly: keep the
  // active roam loop (pause timer or walk leg) untouched. Entering idle from a
  // work goal drops the work route and starts a fresh pause.
  const alreadyRoaming = employee.goal === 'idle' && employee.roaming;
  setEmployeeGoal(employee, 'idle');
  if (alreadyRoaming) {
    return;
  }
  employee.path = [];
  employee.destination = null;
  employee.stuckTimer = 0;
  employee.wandering = false;
  employee.roaming = true;
  employee.timer = simulationConfig.employees.actionPauseSeconds;
}

/** True when the employee is free to roam (idle with the roam loop armed). */
function canRoam(employee: EmployeeState): boolean {
  return employee.goal === 'idle' && employee.roaming;
}

/** Random walkable farm point, inset from the fence, at least minDistance away. */
function randomWanderGoal(state: GameState, employee: EmployeeState): Vec2 {
  const { goalMargin, minDistance } = simulationConfig.idleWander;
  const spanX = FARM_BOUNDS.maxX - FARM_BOUNDS.minX - 2 * goalMargin;
  const spanZ = FARM_BOUNDS.maxZ - FARM_BOUNDS.minZ - 2 * goalMargin;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const point = clampWorkerToFarmBounds({
      x: FARM_BOUNDS.minX + goalMargin + nextRandomValue(state) * spanX,
      z: FARM_BOUNDS.minZ + goalMargin + nextRandomValue(state) * spanZ,
    });
    if (Math.hypot(point.x - employee.x, point.z - employee.z) >= minDistance) {
      return point;
    }
  }
  return clampWorkerToFarmBounds({
    x: FARM_BOUNDS.minX + goalMargin + nextRandomValue(state) * spanX,
    z: FARM_BOUNDS.minZ + goalMargin + nextRandomValue(state) * spanZ,
  });
}

function startIdleWander(state: GameState, employee: EmployeeState): void {
  for (
    let attempt = 0;
    attempt < simulationConfig.idleWander.goalAttempts;
    attempt += 1
  ) {
    const goal = randomWanderGoal(state, employee);
    const path = planWalkableRoute(
      { x: employee.x, z: employee.z },
      goal,
      state,
    );
    if (path.length > 0) {
      employee.path = path;
      employee.destination = goal;
      employee.wandering = true;
      employee.stuckTimer = 0;
      employee.stuckX = employee.x;
      employee.stuckZ = employee.z;
      return;
    }
  }
  // Fully blocked farm: wait before trying again.
  employee.timer = simulationConfig.idleWander.pauseSecondsMax;
}

/**
 * Idle roam loop: pause, walk slowly to a random reachable point, pause again.
 * Any role step that starts real work runs first and takes over the path, so
 * wandering only continues while the employee has nothing to do.
 */
export function stepIdleWander(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  if (!canRoam(employee)) {
    if (employee.goal !== 'idle') {
      employee.wandering = false;
    }
    return;
  }
  if (employee.wandering) {
    if (employee.path.length === 0) {
      employee.wandering = false;
      employee.destination = null;
      employee.timer = nextRandomBetween(
        state,
        simulationConfig.idleWander.pauseSecondsMin,
        simulationConfig.idleWander.pauseSecondsMax,
      );
      return;
    }
    moveAlongPath(
      employee,
      employeeSpeed(state, employee.id) *
        simulationConfig.idleWander.walkSpeedMultiplier,
      dt,
    );
    if (employee.path.length === 0) {
      employee.wandering = false;
      employee.destination = null;
      employee.timer = nextRandomBetween(
        state,
        simulationConfig.idleWander.pauseSecondsMin,
        simulationConfig.idleWander.pauseSecondsMax,
      );
    }
    return;
  }
  if (employee.timer > 0) {
    employee.timer = Math.max(0, employee.timer - dt);
    return;
  }
  startIdleWander(state, employee);
}

export function isHeadingTo(employee: EmployeeState, target: Vec2): boolean {
  if (
    employee.destination !== null &&
    Math.hypot(
      employee.destination.x - target.x,
      employee.destination.z - target.z,
    ) < simulationConfig.employees.waypointEpsilon
  ) {
    return true;
  }
  const waypoint = employee.path[employee.path.length - 1];
  return (
    waypoint !== undefined &&
    Math.hypot(waypoint.x - target.x, waypoint.z - target.z) <
      simulationConfig.employees.waypointEpsilon
  );
}

/**
 * Drops a route whose owner stopped making progress (e.g. a building bought or
 * the truck parked across the waypoint). Returns true when the route was
 * dropped so the caller can re-plan instead of sliding along a dead path.
 */
export function dropStalledRoute(employee: EmployeeState, dt: number): boolean {
  if (employee.path.length === 0) {
    employee.stuckTimer = 0;
    return false;
  }
  const moved =
    Math.hypot(employee.x - employee.stuckX, employee.z - employee.stuckZ) >
    1e-3;
  if (moved) {
    employee.stuckX = employee.x;
    employee.stuckZ = employee.z;
    employee.stuckTimer = 0;
    return false;
  }
  employee.stuckTimer += dt;
  if (employee.stuckTimer < simulationConfig.employees.stuckSeconds) {
    return false;
  }
  employee.path = [];
  employee.destination = null;
  employee.stuckTimer = 0;
  return true;
}

/** Anything that walks a waypoint list with a facing direction. */
export interface PathWalker {
  x: number;
  z: number;
  facing: number;
  path: Vec2[];
}

export function moveAlongPath(employee: PathWalker, speed: number, dt: number) {
  let remaining = speed * dt;
  let safety = 0;
  while (
    remaining > 0 &&
    employee.path.length > 0 &&
    safety < simulationConfig.employees.maxPathSteps
  ) {
    safety += 1;
    const target = employee.path[0];
    if (!target) {
      break;
    }
    const deltaX = target.x - employee.x;
    const deltaZ = target.z - employee.z;
    const distance = Math.hypot(deltaX, deltaZ);
    if (distance > 0.01) {
      employee.facing = Math.atan2(deltaX, deltaZ);
    }
    if (distance <= remaining || distance < 1e-4) {
      employee.x = target.x;
      employee.z = target.z;
      employee.path.shift();
      remaining -= distance;
      continue;
    }
    employee.x += (deltaX / distance) * remaining;
    employee.z += (deltaZ / distance) * remaining;
    remaining = 0;
  }
}

export function hasArrived(employee: EmployeeState): boolean {
  return employee.path.length === 0;
}

/**
 * True once the employee finished walking its route to `target`, or when it
 * already stands within `tolerance`. Service points that sit beside the dirt
 * snap to the nearest dirt cell, so a finished route counts as reached even
 * when the last reachable dirt cell is a little short of the exact point.
 */
export function hasReached(
  employee: EmployeeState,
  target: Vec2,
  tolerance = simulationConfig.employees.arriveDistance,
): boolean {
  if (employee.path.length > 0) {
    return false;
  }
  if (Math.hypot(employee.x - target.x, employee.z - target.z) <= tolerance) {
    return true;
  }
  return (
    employee.destination !== null &&
    Math.hypot(
      employee.destination.x - target.x,
      employee.destination.z - target.z,
    ) < simulationConfig.employees.waypointEpsilon
  );
}

export function waitForPause(employee: EmployeeState, dt: number): boolean {
  if (employee.timer <= 0) {
    return true;
  }
  employee.timer = Math.max(0, employee.timer - dt);
  return employee.timer <= 0;
}

export function employeeSpace(
  state: GameState,
  employee: EmployeeState,
): number {
  const capacity = getEmployeeCarryCapacity(state.upgrades, employee.id);
  return Math.max(0, capacity - employeeCarriedTotal(employee));
}

export type EmployeeStep = (
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
) => void;

const EMPLOYEE_STEPS: Record<AutomationId, EmployeeStep> = {
  autoCollector: stepCollector,
  autoCook: stepCook,
  marketRunner: stepRunner,
  autoTrash: stepTrashCollector,
  feeder: stepFeeder,
  cat: stepCat,
  milkHand: stepMilkHand,
  shopkeeper: stepShopkeeper,
  harvester: stepHarvester,
};

export function updateEmployees(
  state: GameState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (state.accounting.payrollUnpaid) {
    return;
  }
  for (const id of SIMULATED_EMPLOYEE_ORDER) {
    if (!isEmployeeActive(state, id)) {
      continue;
    }
    const employee = state.employees[id];
    if (!employee) {
      continue;
    }
    if (employee.routeRetryTimer > 0) {
      employee.routeRetryTimer = Math.max(0, employee.routeRetryTimer - dt);
    }
    dropStalledRoute(employee, dt);
    const rotted = updateEmployeeCarryRot(
      employee,
      dt,
      getDerivedStats(state.upgrades).rotMultiplier,
    );
    if (rotted > 0) {
      state.stats.eggsRotten += rotted;
    }
    EMPLOYEE_STEPS[id](state, employee, dt, events);
    // Roles only call `idle()` when they have nothing to do. If they still
    // stand idle after their own step (no work taken), roam slowly instead.
    if (id !== 'cat') {
      stepIdleWander(state, employee, dt);
    }
  }
}
