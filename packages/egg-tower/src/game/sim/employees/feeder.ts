import { simulationConfig } from '#/config';
import { getCoopFrontPoint, getDairyGatePoint } from '#/game/layout/positions';
import {
  employeeSpace,
  employeeSpeed,
  hasReached,
  idle,
  moveAlongPath,
  setDestination,
  setEmployeeGoal,
  siloPoint,
  waitForPause,
} from '#/game/sim/sim-employees';
import type { EmployeeState, GameState, Vec2 } from '#/game/types';

/**
 * Caretaker (`feeder`) route.
 *
 * Laying and milking stay automatic from the silo stock (`sim-farm`), so this
 * route is deliberately cosmetic: the load the Caretaker picks up is symbolic
 * and never debits the silo, the drop at the gate credits nothing back, and no
 * transfer events are emitted (they would read as real wheat production to the
 * renderer and SFX layers). The loop is silo pickup -> one gate -> other gate.
 */

/** Animal yards the Caretaker serves, stored in `EmployeeState.targetCoop`. */
const YARD_CHICKEN = 0;
const YARD_CATTLE = 1;

function yardIsOpen(state: GameState, yard: number): boolean {
  return yard === YARD_CHICKEN
    ? state.buildings.chickenArea
    : state.buildings.dairy.built;
}

/** Gate tile of a yard, or null while the yard is not built. */
function yardGatePoint(state: GameState, yard: number): Vec2 | null {
  if (!yardIsOpen(state, yard)) {
    return null;
  }
  if (yard === YARD_CHICKEN) {
    const coop = state.coops[0];
    return coop ? getCoopFrontPoint(coop) : null;
  }
  return getDairyGatePoint();
}

function otherYard(yard: number): number {
  return yard === YARD_CHICKEN ? YARD_CATTLE : YARD_CHICKEN;
}

/** Yard to serve now: the remembered one when open, else the other one. */
function yardToServe(state: GameState, current: number): number | null {
  if (yardIsOpen(state, current)) {
    return current;
  }
  if (yardIsOpen(state, otherYard(current))) {
    return otherYard(current);
  }
  return null;
}

function hasYard(state: GameState): boolean {
  return yardIsOpen(state, YARD_CHICKEN) || yardIsOpen(state, YARD_CATTLE);
}

function routeToYard(
  state: GameState,
  employee: EmployeeState,
  yard: number,
): void {
  const gate = yardGatePoint(state, yard);
  if (!gate) {
    idle(employee);
    return;
  }
  employee.targetCoop = yard;
  setEmployeeGoal(employee, 'feeder-deliver');
  employee.timer = 0;
  setDestination(employee, gate, state);
}

function startFeederGoal(state: GameState, employee: EmployeeState): void {
  if (employee.carriedWheat > 0) {
    const yard = yardToServe(state, employee.targetCoop);
    if (yard === null) {
      idle(employee);
      return;
    }
    routeToYard(state, employee, yard);
    return;
  }
  if (!state.buildings.silo.built || state.buildings.silo.wheat <= 0) {
    idle(employee);
    return;
  }
  if (!hasYard(state)) {
    idle(employee);
    return;
  }
  setEmployeeGoal(employee, 'load-silo');
  employee.timer = 0;
  setDestination(employee, siloPoint(), state);
}

function stepFeederLoad(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  if (!hasReached(employee, siloPoint())) {
    if (employee.path.length === 0) {
      idle(employee);
      return;
    }
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  const space = Math.floor(employeeSpace(state, employee));
  const take = Math.min(space, Math.floor(state.buildings.silo.wheat));
  if (take <= 0) {
    idle(employee);
    return;
  }
  // Symbolic load: the silo stock is untouched because the animals already
  // consume their feed directly from it.
  employee.carriedWheat += take;
  const yard = yardToServe(state, employee.targetCoop);
  if (yard === null) {
    idle(employee);
    return;
  }
  routeToYard(state, employee, yard);
}

function stepFeederDeliver(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  const gate = yardGatePoint(state, employee.targetCoop);
  if (!gate) {
    idle(employee);
    return;
  }
  if (!hasReached(employee, gate)) {
    if (employee.path.length === 0) {
      idle(employee);
      return;
    }
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  if (!waitForPause(employee, dt)) {
    return;
  }
  employee.goal =
    employee.targetCoop === YARD_CHICKEN ? 'feeder-chicken' : 'feeder-cattle';
  employee.timer = simulationConfig.employees.actionPauseSeconds;
}

function stepFeederUnload(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  if (!waitForPause(employee, dt)) {
    return;
  }
  // Cosmetic drop at the gate; production already runs off the silo stock.
  employee.carriedWheat = 0;
  employee.targetCoop = otherYard(employee.targetCoop);
  setEmployeeGoal(employee, 'load-silo');
  employee.timer = 0;
  setDestination(employee, siloPoint(), state);
}

export function stepFeeder(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  switch (employee.goal) {
    case 'load-silo':
      stepFeederLoad(state, employee, dt);
      return;
    case 'feeder-deliver':
      stepFeederDeliver(state, employee, dt);
      return;
    case 'feeder-chicken':
    case 'feeder-cattle':
      stepFeederUnload(state, employee, dt);
      return;
    default:
      startFeederGoal(state, employee);
  }
}
