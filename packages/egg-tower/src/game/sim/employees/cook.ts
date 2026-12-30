import { simulationConfig } from '#/config';
import { getColdCellarPoint } from '#/game/layout/positions';
import { hasColdCellarWork } from '#/game/sim/sim-cold-cellar';
import {
  employeeSpeed,
  hasReached,
  idle,
  isHeadingTo,
  kitchenPoint,
  moveAlongPath,
  setDestination,
} from '#/game/sim/sim-employees';
import { hasKitchenWork } from '#/game/sim/sim-kitchen';
import type { EmployeeState, GameState } from '#/game/types';

function employeeAt(point: { x: number; z: number }) {
  return (state: GameState, employee: EmployeeState) =>
    hasReached(employee, point, simulationConfig.employees.arriveDistance);
}

function moveTo(
  state: GameState,
  employee: EmployeeState,
  point: { x: number; z: number },
  dt: number,
): void {
  if (employeeAt(point)(state, employee)) {
    return;
  }
  if (!isHeadingTo(employee, point)) {
    setDestination(employee, point, state);
  }
  moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
}

/**
 * Baker: works the barn kitchen (cook/mill/bake) when there is kitchen work,
 * otherwise walks to the cold cellar hatch for dairy churn work.
 */
function cookAtWorkstation(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  const hasKitchen = state.buildings.barnBuilt && hasKitchenWork(state);
  const hasCellar = state.buildings.coldCellar && hasColdCellarWork(state);
  if (!hasKitchen && !hasCellar) {
    idle(employee);
    return;
  }
  const point = hasKitchen ? kitchenPoint() : getColdCellarPoint();
  if (!employeeAt(point)(state, employee)) {
    moveTo(state, employee, point, dt);
    return;
  }
  if (hasKitchen && !hasKitchenWork(state) && hasCellar) {
    moveTo(state, employee, getColdCellarPoint(), dt);
  }
}

export function stepCook(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  cookAtWorkstation(state, employee, dt);
}
