import { simulationConfig } from '#/config';
import {
  getDerivedStats,
  getEmployeeCarryCapacity,
} from '#/game/derived-stats';
import { getCoopFrontPoint } from '#/game/layout/positions';
import type { EmployeeStep } from '#/game/sim/employees/movement';
import {
  approachPoint,
  employeeSpace,
  idle,
  kitchenPoint,
  setDestination,
  setEmployeeGoal,
  waitForPause,
} from '#/game/sim/employees/movement';
import type { EmployeeState, GameState, SimulationEvent } from '#/game/types';

function pickNearestEggCoop(state: GameState, employee: EmployeeState): number {
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  state.coops.forEach((coop, index) => {
    if (!coop.unlocked || coop.eggs <= 0) {
      return;
    }
    const distance = Math.hypot(employee.x - coop.x, employee.z - coop.z);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

function pickUpFromCoop(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const coop = state.coops[employee.targetCoop];
  if (!coop?.unlocked) {
    return;
  }
  const space = employeeSpace(state, employee);
  const take = Math.min(space, coop.eggs);
  if (take <= 0) {
    return;
  }
  coop.eggs -= take;
  employee.carriedRaw += take;
  state.stats.eggsCollected += take;
  events.push({
    type: 'egg-transfer',
    from: { x: coop.x, z: coop.z + 1.25 },
    to: { x: employee.x, z: employee.z },
    toTarget: 'employee',
    count: take,
    cooked: false,
    product: 'rawEgg',
  });
}

function deliverToKitchen(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  if (!state.buildings.barnBuilt) {
    return;
  }
  const derived = getDerivedStats(state.upgrades);
  const room = Math.max(
    0,
    derived.kitchenRawCapacity - state.kitchen.raw - state.kitchen.rawRotten,
  );
  const deposit = Math.min(employee.carriedRaw, room);
  if (deposit <= 0) {
    return;
  }
  employee.carriedRaw -= deposit;
  state.kitchen.raw += deposit;
  events.push({
    type: 'egg-transfer',
    from: { x: employee.x, z: employee.z },
    to: kitchenPoint(),
    toTarget: 'kitchen',
    count: deposit,
    cooked: false,
    product: 'rawEgg',
  });
}

function nextCollectorGoal(state: GameState, employee: EmployeeState): void {
  setEmployeeGoal(employee, 'deliver-kitchen');
  employee.timer = simulationConfig.employees.actionPauseSeconds;
  setDestination(employee, kitchenPoint(), state);
}

function startCollectorGoal(
  state: GameState,
  employee: EmployeeState,
  _dt: number,
): void {
  if (!state.buildings.barnBuilt) {
    return;
  }
  const capacity = getEmployeeCarryCapacity(state.upgrades, employee.id);
  if (employee.carriedRaw >= capacity) {
    nextCollectorGoal(state, employee);
    return;
  }
  const coopIndex = pickNearestEggCoop(state, employee);
  if (coopIndex < 0) {
    return;
  }
  setEmployeeGoal(employee, 'collect');
  employee.targetCoop = coopIndex;
  const coop = state.coops[coopIndex];
  if (coop) {
    setDestination(employee, getCoopFrontPoint(coop), state);
  }
}

const stepCollectorAtCoop: EmployeeStep = (state, employee, dt, events) => {
  const coop = state.coops[employee.targetCoop];
  const target = coop ? getCoopFrontPoint(coop) : null;
  if (!target) {
    idle(employee);
    return;
  }
  const approach = approachPoint(state, employee, target, dt);
  if (approach === 'blocked') {
    idle(employee);
    return;
  }
  if (approach !== 'arrived') {
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  pickUpFromCoop(state, employee, events);
  nextCollectorGoal(state, employee);
};

const stepCollectorDelivering: EmployeeStep = (state, employee, dt, events) => {
  const approach = approachPoint(state, employee, kitchenPoint(), dt);
  if (approach === 'blocked') {
    idle(employee);
    return;
  }
  if (approach !== 'arrived') {
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  if (employee.goal === 'deliver-kitchen') {
    deliverToKitchen(state, employee, events);
    setEmployeeGoal(
      employee,
      employee.carriedRaw > 0 ? 'deliver-kitchen' : 'idle',
    );
    if (employee.carriedRaw > 0) {
      employee.timer = simulationConfig.employees.actionPauseSeconds;
    }
    return;
  }
  setEmployeeGoal(employee, 'idle');
  employee.timer = simulationConfig.employees.actionPauseSeconds;
};

export function stepCollector(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  if (employee.goal === 'idle') {
    startCollectorGoal(state, employee, dt);
  }
  if (employee.goal === 'collect') {
    stepCollectorAtCoop(state, employee, dt, events);
    return;
  }
  if (employee.goal === 'deliver-kitchen') {
    stepCollectorDelivering(state, employee, dt, events);
  }
}
