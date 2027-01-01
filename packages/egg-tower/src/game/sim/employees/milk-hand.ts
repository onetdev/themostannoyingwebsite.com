import { simulationConfig } from '#/config';
import { getMilkStorageCapacity } from '#/game/derived-stats';
import { getColdCellarPoint, getDairyGatePoint } from '#/game/layout/positions';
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

/**
 * Milk Hand: collects milk cans from the cattle area and carries them to the
 * barn kitchen (or the cold cellar hatch when one is built, where churning
 * happens). Unlike the Caretaker, the milk load is real stock: it leaves
 * `buildings.dairy.milk` on pickup and lands in `kitchen.milk` on delivery,
 * clamped by the milk storage capacity.
 *
 * It walks only the dirt path network like the other paid helpers, snapping
 * to the cattle gate and the kitchen/cellar service point.
 */

function milkRoom(state: GameState): number {
  return Math.max(
    0,
    getMilkStorageCapacity(state.purchases) -
      state.kitchen.milk -
      state.kitchen.milkRotten,
  );
}

function milkDeliveryPoint(state: GameState): { x: number; z: number } {
  return state.purchases['cold-cellar'] >= 1
    ? getColdCellarPoint()
    : kitchenPoint();
}

function takeMilkAtGate(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const dairy = state.buildings.dairy;
  const space = Math.floor(employeeSpace(state, employee));
  const take = Math.min(space, Math.floor(dairy.milk));
  if (take <= 0) {
    return;
  }
  dairy.milk -= take;
  employee.carriedMilk += take;
  state.stats.milkCollected += take;
  events.push({
    type: 'egg-transfer',
    from: getDairyGatePoint(),
    to: { x: employee.x, z: employee.z },
    toTarget: 'employee',
    count: take,
    cooked: false,
    product: 'milk',
  });
}

function depositMilkAtBarn(
  state: GameState,
  employee: EmployeeState,
  events: SimulationEvent[],
): void {
  const carried = Math.floor(employee.carriedMilk);
  const room = milkRoom(state);
  const deposit = Math.min(carried, room);
  if (deposit <= 0) {
    return;
  }
  employee.carriedMilk -= deposit;
  state.kitchen.milk += deposit;
  events.push({
    type: 'egg-transfer',
    from: { x: employee.x, z: employee.z },
    to: milkDeliveryPoint(state),
    toTarget: 'kitchen',
    count: deposit,
    cooked: false,
    product: 'milk',
  });
}

function startMilkGoal(state: GameState, employee: EmployeeState): void {
  const dairy = state.buildings.dairy;
  if (state.purchases['cattle-area'] < 1) {
    idle(employee);
    return;
  }
  if (employee.carriedMilk > 0) {
    if (milkRoom(state) > 0) {
      setEmployeeGoal(employee, 'deliver-barn');
      employee.timer = 0;
      setDestination(employee, milkDeliveryPoint(state), state);
      return;
    }
    // Storage is full: wait with the load until room opens.
    idle(employee);
    return;
  }
  const hasSpace = Math.floor(employeeSpace(state, employee)) > 0;
  if (!hasSpace || Math.floor(dairy.milk) <= 0) {
    idle(employee);
    return;
  }
  setEmployeeGoal(employee, 'collect-milk');
  employee.timer = 0;
  setDestination(employee, getDairyGatePoint(), state);
}

function stepMilkHandCollecting(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  const approach = approachPoint(state, employee, getDairyGatePoint(), dt);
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
  takeMilkAtGate(state, employee, events);
  if (employee.carriedMilk > 0 && milkRoom(state) > 0) {
    setEmployeeGoal(employee, 'deliver-barn');
    employee.timer = 0;
    setDestination(employee, milkDeliveryPoint(state), state);
    return;
  }
  idle(employee);
}

function stepMilkHandDelivering(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  const approach = approachPoint(state, employee, milkDeliveryPoint(state), dt);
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
  depositMilkAtBarn(state, employee, events);
  if (employee.carriedMilk > 0 && milkRoom(state) > 0) {
    employee.timer = simulationConfig.employees.actionPauseSeconds;
    return;
  }
  idle(employee);
}

export function stepMilkHand(
  state: GameState,
  employee: EmployeeState,
  dt: number,
  events: SimulationEvent[],
): void {
  switch (employee.goal) {
    case 'collect-milk':
      stepMilkHandCollecting(state, employee, dt, events);
      return;
    case 'deliver-barn':
      stepMilkHandDelivering(state, employee, dt, events);
      return;
    default:
      startMilkGoal(state, employee);
  }
}
