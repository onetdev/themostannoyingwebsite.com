import { distanceBetween } from '../../config';
import type { EmployeeState, GameState } from '../../types';
import {
  ARRIVE_DISTANCE,
  employeeSpeed,
  idle,
  isHeadingTo,
  kitchenPoint,
  moveAlongPath,
  setDestination,
} from '../sim-employees';
import { hasKitchenWork } from '../sim-kitchen';

function cookAtWindow(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  if (!state.buildings.barnBuilt) {
    return;
  }
  const kitchen = kitchenPoint();
  if (distanceBetween(employee, kitchen) > ARRIVE_DISTANCE) {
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
