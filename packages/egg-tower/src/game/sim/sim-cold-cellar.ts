import { buildingsConfig } from '#/config';
import { type DerivedStats, getDerivedStats } from '#/game/derived-stats';
import { FARM_LAYOUT, getColdCellarPoint } from '#/game/layout/positions';
import type { GameState, KitchenState } from '#/game/types';

/**
 * Cold cellar dairy churn: milk is churned into cheese and butter inside the
 * cold cellar (not the barn kitchen). The stock fields still live on
 * `kitchen` so existing saves stay valid; only where the work happens moved.
 */

export type DairyRecipe = 'cheese' | 'butter';

/**
 * The kitchen contract has a single `churnTimer`, so it tracks progress for the
 * selected dairy recipe. Cheese is preferred whenever two milk are available
 * and there is cheese room; butter runs only for a lone milk or when cheese
 * storage is full.
 */
export function selectDairyRecipe(kitchen: KitchenState): DairyRecipe | null {
  const cheeseRoom =
    kitchen.cheese + kitchen.cheeseRotten <
    buildingsConfig.dairy.productCapacity;
  const butterRoom =
    kitchen.butter + kitchen.butterRotten <
    buildingsConfig.dairy.productCapacity;
  if (kitchen.milk >= 2 && cheeseRoom) {
    return 'cheese';
  }
  if (kitchen.milk >= 1 && butterRoom) {
    return 'butter';
  }
  return null;
}

export function hasColdCellarWork(state: GameState): boolean {
  return (
    state.buildings.coldCellar && selectDairyRecipe(state.kitchen) !== null
  );
}

function churnDuration(recipe: DairyRecipe, derived: DerivedStats): number {
  return recipe === 'cheese'
    ? derived.cheeseChurnDuration
    : derived.butterChurnDuration;
}

function churnRecipe(
  state: GameState,
  recipe: DairyRecipe,
  derived: DerivedStats,
): void {
  const { kitchen } = state;
  if (recipe === 'cheese') {
    const room =
      buildingsConfig.dairy.productCapacity -
      (kitchen.cheese + kitchen.cheeseRotten);
    const cheeseMake = Math.min(
      1 + derived.dairyBatch,
      Math.floor(kitchen.milk / 2),
      room,
    );
    if (cheeseMake <= 0) {
      return;
    }
    const milkUsed = cheeseMake * 2;
    kitchen.milk -= milkUsed;
    kitchen.cheese += cheeseMake;
    state.stats.cheeseMade += cheeseMake;
    state.stats.milkChurned += milkUsed;
    return;
  }
  const room =
    buildingsConfig.dairy.productCapacity -
    (kitchen.butter + kitchen.butterRotten);
  const butterMake = Math.min(1 + derived.dairyBatch, kitchen.milk, room);
  if (butterMake <= 0) {
    return;
  }
  kitchen.milk -= butterMake;
  kitchen.butter += butterMake;
  state.stats.butterMade += butterMake;
  state.stats.milkChurned += butterMake;
}

/**
 * Advances the cold cellar churn when someone is working it (worker at the
 * hatch or the Baker employee). Milk instead of a built cellar drains the
 * timer; without the cellar milk is left alone for the barn fallback.
 */
export function updateColdCellar(
  state: GameState,
  dt: number,
  nearCellar: boolean,
): void {
  const { kitchen, buildings } = state;
  const employee = state.employees.autoCook;
  const employeeAtCellar =
    buildings.coldCellar &&
    state.automation.autoCook &&
    !state.accounting.payrollUnpaid &&
    employee !== undefined &&
    Math.hypot(
      employee.x - getColdCellarPoint().x,
      employee.z - getColdCellarPoint().z,
    ) <= 0.45;
  const canWork = nearCellar || employeeAtCellar;
  if (!canWork || !buildings.coldCellar) {
    return;
  }
  if (selectDairyRecipe(kitchen) === null) {
    kitchen.churnTimer = 0;
    return;
  }
  const derived = getDerivedStats(state.upgrades);
  kitchen.churnTimer += dt;
  let batches = 0;
  while (batches < buildingsConfig.kitchen.maxRecipeBatches) {
    const recipe = selectDairyRecipe(kitchen);
    if (recipe === null) {
      kitchen.churnTimer = 0;
      break;
    }
    const duration = churnDuration(recipe, derived);
    if (kitchen.churnTimer < duration) {
      break;
    }
    kitchen.churnTimer -= duration;
    churnRecipe(state, recipe, derived);
    batches += 1;
  }
}

/**
 * Legacy barn fallback: before the cold cellar existed, milk was delivered to
 * the barn and churned there. The barn no longer churns; this is kept only so
 * the old transfer point and imports stay typed. New code targets the cellar.
 */
export const COLD_CELLAR_TRANSFER_POINT = FARM_LAYOUT.coldCellar;
