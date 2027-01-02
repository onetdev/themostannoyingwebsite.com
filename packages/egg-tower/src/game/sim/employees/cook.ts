import { getColdCellarPoint } from '#/game/layout/positions';
import {
  approachPoint,
  idle,
  kitchenPoint,
} from '#/game/sim/employees/movement';
import { hasColdCellarWork } from '#/game/sim/sim-cold-cellar';
import { hasKitchenWork } from '#/game/sim/sim-kitchen';
import type { EmployeeState, GameState, Vec2 } from '#/game/types';

function moveTo(
  state: GameState,
  employee: EmployeeState,
  point: Vec2,
  dt: number,
): void {
  if (approachPoint(state, employee, point, dt) === 'blocked') {
    idle(employee);
  }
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
  const hasKitchen = state.purchases.barn >= 1 && hasKitchenWork(state);
  const hasCellar =
    state.purchases['cold-cellar'] >= 1 && hasColdCellarWork(state);
  if (!hasKitchen && !hasCellar) {
    idle(employee);
    return;
  }
  const point = hasKitchen ? kitchenPoint() : getColdCellarPoint();
  const approach = approachPoint(state, employee, point, dt);
  if (approach === 'blocked') {
    idle(employee);
    return;
  }
  if (approach !== 'arrived') {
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
