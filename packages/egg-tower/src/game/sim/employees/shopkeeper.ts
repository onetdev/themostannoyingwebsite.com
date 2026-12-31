import { distanceBetween } from '#/game/derived-stats';
import { STATION_POINTS } from '#/game/layout/positions';
import {
  approachPoint,
  idle,
  isHeadingTo,
  setDestination,
  setEmployeeGoal,
} from '#/game/sim/employees/movement';
import type { EmployeeState, GameState } from '#/game/types';

/**
 * Shopkeeper: walks to the sales stand and works the counter. While they stand
 * at the stand, `sim-worker` treats the stand as staffed and sells from its
 * stock even when the worker and the Seller are elsewhere. No goods move; the
 * Shopkeeper only holds position.
 */

/** Distance from the stand point at which a Shopkeeper counts as working it. */
export const SHOPKEEPER_STAND_RADIUS = 1.4;

function isAtStand(_state: GameState, employee: EmployeeState): boolean {
  return (
    distanceBetween(employee, STATION_POINTS.stand) <= SHOPKEEPER_STAND_RADIUS
  );
}

function stepToStand(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  if (isAtStand(state, employee)) {
    return;
  }
  if (!isHeadingTo(employee, STATION_POINTS.stand)) {
    setDestination(employee, STATION_POINTS.stand, state);
  }
  const approach = approachPoint(state, employee, STATION_POINTS.stand, dt);
  if (approach === 'blocked') {
    idle(employee);
  }
}

/** True when a hired Shopkeeper is physically staffing the stand right now. */
export function isShopkeeperAtStand(state: GameState): boolean {
  if (!state.automation.shopkeeper || state.accounting.payrollUnpaid) {
    return false;
  }
  const employee = state.employees.shopkeeper;
  return employee !== undefined && isAtStand(state, employee);
}

export function stepShopkeeper(
  state: GameState,
  employee: EmployeeState,
  dt: number,
): void {
  setEmployeeGoal(employee, 'shop-stand');
  stepToStand(state, employee, dt);
}
