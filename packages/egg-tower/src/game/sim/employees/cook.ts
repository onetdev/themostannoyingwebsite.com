import { simulationConfig } from '#/config';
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

function cookAtWindow(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  if (!state.buildings.barnBuilt) {
    return;
  }
  const kitchen = kitchenPoint();
  if (
    !hasReached(employee, kitchen, simulationConfig.employees.arriveDistance)
  ) {
    if (!isHeadingTo(employee, kitchen)) {
      setDestination(employee, kitchen, state);
    }
    moveAlongPath(employee, employeeSpeed(state, employee.id), dt);
    return;
  }
  if (!hasKitchenWork(state)) {
    idle(employee);
  }
}

export function stepCook(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  cookAtWindow(state, employee, dt);
}
