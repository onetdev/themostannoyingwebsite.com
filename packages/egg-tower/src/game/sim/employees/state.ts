import { AUTOMATION_DEFINITIONS, type AutomationId } from '#/game/progression';
import type { EmployeeState } from '#/game/types';

export function createEmployeeState(id: AutomationId): EmployeeState {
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
