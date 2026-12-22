import {
  BREAD_CAPACITY,
  DAIRY_PRODUCT_CAPACITY,
  distanceBetween,
  FLOUR_CAPACITY,
  getDerivedStats,
} from '../../config';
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

function hasCookWork(
  state: GameState,
  derived: ReturnType<typeof getDerivedStats>,
): boolean {
  return (
    state.kitchen.raw > 0 &&
    state.kitchen.cooked + state.kitchen.cookedRotten <
      derived.kitchenCookedCapacity
  );
}

function hasMillWork(state: GameState): boolean {
  if (!state.buildings.bakery) {
    return false;
  }
  const flourRoom =
    FLOUR_CAPACITY - (state.kitchen.flour + state.kitchen.flourRotten);
  return flourRoom > 0 && state.buildings.silo.wheat >= 1;
}

function hasBakeWork(state: GameState): boolean {
  if (!state.buildings.bakery) {
    return false;
  }
  const breadRoom =
    BREAD_CAPACITY - (state.kitchen.bread + state.kitchen.breadRotten);
  return state.kitchen.flour >= 1 && state.kitchen.raw >= 1 && breadRoom > 0;
}

function hasDairyWork(state: GameState): boolean {
  if (!state.buildings.dairy.built) {
    return false;
  }
  const cheeseRoom =
    state.kitchen.cheese + state.kitchen.cheeseRotten < DAIRY_PRODUCT_CAPACITY;
  const butterRoom =
    state.kitchen.butter + state.kitchen.butterRotten < DAIRY_PRODUCT_CAPACITY;
  return (
    (state.kitchen.milk >= 1 && butterRoom) ||
    (state.kitchen.milk >= 2 && cheeseRoom)
  );
}

function kitchenHasWork(state: GameState): boolean {
  const derived = getDerivedStats(state.upgrades);
  return (
    hasCookWork(state, derived) ||
    hasMillWork(state) ||
    hasBakeWork(state) ||
    hasDairyWork(state)
  );
}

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
  if (!kitchenHasWork(state)) {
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
