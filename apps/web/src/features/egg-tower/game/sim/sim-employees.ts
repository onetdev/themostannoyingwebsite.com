import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
  getBarnPoint,
  getBarnSiloPoint,
  getCoopEggCapacity,
  getDairyCapacity,
  getDairyGatePoint,
  getDerivedStats,
  getEmployeeCarryCapacity,
  getSiloCapacity,
  getTrashPoint,
  HARVESTER_SPEED_MULTIPLIER,
  STATION_POINTS,
} from '../config';
import { planDirtPath } from '../layout/path-network';
import type { EmployeeState, GameState, SimulationEvent, Vec2 } from '../types';
import { getActiveObstacles } from './collision';
import { stepCollector } from './employees/collector';
import { stepCook } from './employees/cook';
import { stepHarvester } from './employees/harvester';
import { stepRunner } from './employees/runner';
import { stepTrashCollector } from './employees/trash';
import { stepRot } from './rot';

export const ARRIVE_DISTANCE = 0.12;
export const PICKUP_RADIUS = 0.2;
export const ACTION_PAUSE = 0.25;
export const WAYPOINT_EPSILON = 0.05;
const MAX_PATH_STEPS = 8;

export function createEmployees(): Record<AutomationId, EmployeeState> {
  const create = (id: AutomationId): EmployeeState => {
    const { home } = AUTOMATION_DEFINITIONS[id];
    return {
      id,
      x: home.x,
      z: home.z,
      facing: 0,
      goal: 'idle',
      targetCoop: 0,
      rottenSource: null,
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
    };
  };
  return {
    autoCollector: create('autoCollector'),
    autoCook: create('autoCook'),
    marketRunner: create('marketRunner'),
    autoTrash: create('autoTrash'),
    harvester: create('harvester'),
  };
}

function resetEmployee(employee: EmployeeState): EmployeeState {
  const definition = AUTOMATION_DEFINITIONS[employee.id];
  return {
    ...employee,
    x: definition.home.x,
    z: definition.home.z,
    facing: 0,
    goal: 'idle',
    targetCoop: 0,
    rottenSource: null,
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
  };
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

/**
 * Fires a hired employee with no refund. Carried fresh eggs are returned to
 * their nearest source stock (any overflow is discarded), carried wheat/milk
 * goes back to the silo/dairy, and carried rotten eggs go to the trash.
 */
export function fireEmployee(state: GameState, id: AutomationId): GameState {
  if (!state.automation[id]) {
    return state;
  }
  const employee = state.employees[id];
  let trashed = 0;
  let nextCoops = state.coops;
  let nextKitchen = state.kitchen;
  let nextBuildings = state.buildings;
  if (employee) {
    trashed += Math.floor(employee.carriedRotten);
    const derived = getDerivedStats(state.upgrades);
    if (id === 'autoCollector') {
      const coopIndex = state.coops.findIndex((entry) => entry.unlocked);
      const coop = state.coops[coopIndex];
      if (coop) {
        const room = Math.max(
          0,
          getCoopEggCapacity(coop.storageLevel) - coop.eggs - coop.rotten,
        );
        const returned = Math.min(
          room,
          Math.floor(employee.carriedRaw + employee.carriedCooked),
        );
        trashed +=
          Math.floor(employee.carriedRaw + employee.carriedCooked) - returned;
        nextCoops = state.coops.map((entry, index) =>
          index === coopIndex
            ? { ...entry, eggs: entry.eggs + returned }
            : entry,
        );
      } else {
        trashed += Math.floor(employee.carriedRaw + employee.carriedCooked);
      }
    } else if (id === 'harvester') {
      // Wheat/milk go back to their source buildings, eggs to the barn.
      const returnWheat = Math.floor(employee.carriedWheat);
      const siloRoom = Math.max(
        0,
        getSiloCapacity(state.buildings.silo.level) -
          state.buildings.silo.wheat,
      );
      const wheatReturned = Math.min(siloRoom, returnWheat);
      trashed += returnWheat - wheatReturned;
      const returnMilk = Math.floor(employee.carriedMilk);
      const dairyRoom = Math.max(
        0,
        getDairyCapacity(state.buildings.dairy.level) -
          state.buildings.dairy.milk,
      );
      const milkReturned = Math.min(dairyRoom, returnMilk);
      trashed += returnMilk - milkReturned;
      nextBuildings = {
        ...state.buildings,
        silo: {
          ...state.buildings.silo,
          wheat: state.buildings.silo.wheat + wheatReturned,
        },
        dairy: {
          ...state.buildings.dairy,
          milk: state.buildings.dairy.milk + milkReturned,
        },
      };
    } else {
      const raw = Math.floor(employee.carriedRaw);
      const cooked = Math.floor(employee.carriedCooked);
      const rawRoom = Math.max(
        0,
        derived.kitchenRawCapacity -
          state.kitchen.raw -
          state.kitchen.rawRotten,
      );
      const cookedRoom = Math.max(
        0,
        derived.kitchenCookedCapacity -
          state.kitchen.cooked -
          state.kitchen.cookedRotten,
      );
      const returnedRaw = Math.min(rawRoom, raw);
      const returnedCooked = Math.min(cookedRoom, cooked);
      trashed += raw - returnedRaw + (cooked - returnedCooked);
      nextKitchen = {
        ...state.kitchen,
        raw: state.kitchen.raw + returnedRaw,
        cooked: state.kitchen.cooked + returnedCooked,
      };
      for (const item of employee.carriedSpecialty) {
        const count = Math.floor(item.count);
        if (count <= 0) continue;
        if (item.product === 'bread') {
          nextKitchen = {
            ...nextKitchen,
            bread: nextKitchen.bread + count,
          };
        } else if (item.product === 'milk') {
          nextKitchen = { ...nextKitchen, milk: nextKitchen.milk + count };
        } else if (item.product === 'cheese') {
          nextKitchen = { ...nextKitchen, cheese: nextKitchen.cheese + count };
        } else if (item.product === 'butter') {
          nextKitchen = { ...nextKitchen, butter: nextKitchen.butter + count };
        }
      }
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
      eggsTrashed: state.stats.eggsTrashed + trashed,
    },
  };
}

export function updateEmployeeCarryRot(
  employee: EmployeeState,
  dt: number,
  rotMultiplier = 1,
): number {
  const result = stepRot(
    employee.carriedRaw + employee.carriedCooked,
    employee.carriedRotten,
    employee.carriedRotTimer,
    dt * rotMultiplier,
  );
  if (result.rotted <= 0) {
    employee.carriedRotTimer = result.timer;
    return 0;
  }
  let spoil = result.rotted;
  const rawSpoil = Math.min(employee.carriedRaw, spoil);
  employee.carriedRaw -= rawSpoil;
  spoil -= rawSpoil;
  if (spoil > 0) {
    employee.carriedCooked = Math.max(0, employee.carriedCooked - spoil);
  }
  employee.carriedRotten += result.rotted;
  employee.carriedRotTimer = result.timer;
  return result.rotted;
}

export function employeeSpeed(state: GameState, id?: AutomationId): number {
  const base = getDerivedStats(state.upgrades).employeeSpeed;
  return id === 'harvester' ? base * HARVESTER_SPEED_MULTIPLIER : base;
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

export function dairyPoint(): Vec2 {
  return getDairyGatePoint();
}

function activeObstacles(state: GameState) {
  return getActiveObstacles(
    state.coops,
    state.dataCenterLevel,
    state.buildings,
    state.truck,
  );
}

function planPath(from: Vec2, to: Vec2, state: GameState): Vec2[] {
  const planned = planDirtPath(from, to, activeObstacles(state));
  if (planned.length > 0) {
    return planned;
  }
  // No dirt route exists (e.g. an unlocked building blocks every spur):
  // wait in place rather than walking across grass.
  return [];
}

export function setDestination(
  employee: EmployeeState,
  target: Vec2,
  state: GameState,
): void {
  // Already at the destination: no detour. The dirt grid snaps to cell
  // centers, so planning from a point onto itself can yield a tiny loop that
  // makes an idle employee step away and back every frame.
  if (
    Math.hypot(employee.x - target.x, employee.z - target.z) <= ARRIVE_DISTANCE
  ) {
    employee.path = [];
    return;
  }
  employee.path = planPath({ x: employee.x, z: employee.z }, target, state);
}

export function idle(employee: EmployeeState): void {
  // Idle employees stand still: no route home, no wandering.
  employee.goal = 'idle';
  employee.path = [];
  employee.timer = ACTION_PAUSE;
}

export function isHeadingTo(employee: EmployeeState, target: Vec2): boolean {
  const waypoint = employee.path[employee.path.length - 1];
  return (
    waypoint !== undefined &&
    Math.hypot(waypoint.x - target.x, waypoint.z - target.z) < WAYPOINT_EPSILON
  );
}

export function moveAlongPath(
  employee: EmployeeState,
  speed: number,
  dt: number,
) {
  let remaining = speed * dt;
  let safety = 0;
  while (remaining > 0 && employee.path.length > 0 && safety < MAX_PATH_STEPS) {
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
  for (const id of AUTOMATION_ORDER) {
    if (!state.automation[id]) {
      continue;
    }
    const employee = state.employees[id];
    if (!employee) {
      continue;
    }
    const rotted = updateEmployeeCarryRot(
      employee,
      dt,
      getDerivedStats(state.upgrades).rotMultiplier,
    );
    if (rotted > 0) {
      state.stats.eggsRotten += rotted;
    }
    EMPLOYEE_STEPS[id](state, employee, dt, events);
  }
}
