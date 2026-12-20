import { distanceBetween, getDerivedStats } from '../../config';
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
  const derived = getDerivedStats(state.upgrades);
  const hasCookWork =
    state.kitchen.raw > 0 &&
    state.kitchen.cooked + state.kitchen.cookedRotten <
      derived.kitchenCookedCapacity;
  const hasBakeryWork =
    state.buildings.bakery &&
    (state.kitchen.cornmeal >= 1
      ? state.kitchen.raw >= 1
      : state.buildings.silo.corn >= 1);
  const hasDairyWork = state.buildings.dairy.built && state.kitchen.milk >= 1;
  if (!hasCookWork && !hasBakeryWork && !hasDairyWork) {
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
