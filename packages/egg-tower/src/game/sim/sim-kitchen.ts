import { buildingsConfig, economyConfig, productionConfig } from '#/config';
import {
  type DerivedStats,
  getBreadCapacity,
  getDerivedStats,
} from '#/game/derived-stats';
import { STATION_POINTS } from '#/game/layout/positions';
import type { GameState, KitchenState } from '#/game/types';

function roomFor(fresh: number, rotten: number, capacity: number): number {
  return Math.max(0, capacity - fresh - rotten);
}

/** Bread stock room from the bakery's one-time storage tiers. */
function breadRoom(state: GameState): number {
  const { kitchen } = state;
  return roomFor(
    kitchen.bread,
    kitchen.breadRotten,
    getBreadCapacity(state.buildings),
  );
}

export function hasCookWork(state: GameState, derived: DerivedStats): boolean {
  return (
    state.kitchen.raw > 0 &&
    state.kitchen.cooked + state.kitchen.cookedRotten <
      derived.kitchenCookedCapacity
  );
}

function canMill(state: GameState): boolean {
  const { kitchen } = state;
  return (
    roomFor(
      kitchen.flour,
      kitchen.flourRotten,
      productionConfig.flourCapacity,
    ) > 0 && state.buildings.silo.wheat >= 1
  );
}

export function hasMillWork(state: GameState): boolean {
  return state.buildings.bakery && canMill(state);
}

function canBake(state: GameState): boolean {
  const { kitchen } = state;
  return kitchen.flour >= 1 && kitchen.raw >= 1 && breadRoom(state) > 0;
}

export function hasBakeWork(state: GameState): boolean {
  return state.buildings.bakery && canBake(state);
}

function runCookedEggs(
  state: GameState,
  derived: DerivedStats,
  dt: number,
): void {
  const { kitchen } = state;
  if (!hasCookWork(state, derived)) {
    kitchen.cookTimer = 0;
    return;
  }
  kitchen.cookTimer += dt;
  let batches = 0;
  while (
    batches < buildingsConfig.kitchen.maxRecipeBatches &&
    kitchen.cookTimer >= derived.cookDuration &&
    kitchen.raw > 0 &&
    kitchen.cooked + kitchen.cookedRotten < derived.kitchenCookedCapacity
  ) {
    kitchen.cookTimer -= derived.cookDuration;
    const cooked = Math.min(
      derived.cookBatch,
      kitchen.raw,
      derived.kitchenCookedCapacity - kitchen.cooked - kitchen.cookedRotten,
    );
    if (cooked <= 0) {
      break;
    }
    kitchen.raw -= cooked;
    kitchen.cooked += cooked;
    state.stats.eggsCooked += cooked;
    batches += 1;
  }
}

function runMill(state: GameState, derived: DerivedStats, dt: number): boolean {
  const { buildings, kitchen } = state;
  if (!canMill(state)) {
    kitchen.millTimer = 0;
    return false;
  }
  kitchen.millTimer += dt;
  let batches = 0;
  while (
    batches < buildingsConfig.kitchen.maxRecipeBatches &&
    kitchen.millTimer >= derived.millDuration &&
    buildings.silo.wheat >= 1 &&
    kitchen.flour + kitchen.flourRotten < productionConfig.flourCapacity
  ) {
    kitchen.millTimer -= derived.millDuration;
    buildings.silo.wheat -= 1;
    kitchen.flour += 1;
    batches += 1;
  }
  return true;
}

function runBake(state: GameState, derived: DerivedStats, dt: number): boolean {
  const { kitchen } = state;
  if (!canBake(state)) {
    kitchen.bakeTimer = 0;
    return false;
  }
  kitchen.bakeTimer += dt;
  let batches = 0;
  while (
    batches < buildingsConfig.kitchen.maxRecipeBatches &&
    kitchen.bakeTimer >= derived.bakeDuration &&
    kitchen.flour >= 1 &&
    kitchen.raw >= 1 &&
    breadRoom(state) > 0
  ) {
    const breadMake = Math.min(
      1 + derived.bakeryBatch,
      kitchen.flour,
      kitchen.raw,
      breadRoom(state),
    );
    if (breadMake <= 0) {
      break;
    }
    kitchen.bakeTimer -= derived.bakeDuration;
    kitchen.flour -= breadMake;
    kitchen.raw -= breadMake;
    kitchen.bread += breadMake;
    state.stats.breadBaked += breadMake;
    batches += 1;
  }
  return true;
}

type DairyRecipe = 'cheese' | 'butter';

/**
 * The kitchen contract has a single `churnTimer`, so it tracks progress for the
 * selected dairy recipe. Cheese is preferred whenever two milk are available
 * and there is cheese room; butter runs only for a lone milk or when cheese
 * storage is full.
 */
function selectDairyRecipe(kitchen: KitchenState): DairyRecipe | null {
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

export function hasDairyWork(state: GameState): boolean {
  return (
    state.buildings.dairy.built && selectDairyRecipe(state.kitchen) !== null
  );
}

export function hasKitchenWork(state: GameState): boolean {
  const derived = getDerivedStats(state.upgrades);
  return (
    hasCookWork(state, derived) ||
    hasMillWork(state) ||
    hasBakeWork(state) ||
    hasDairyWork(state)
  );
}

function dairyDuration(recipe: DairyRecipe, derived: DerivedStats): number {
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

function runChurn(
  state: GameState,
  derived: DerivedStats,
  dt: number,
): boolean {
  const { kitchen } = state;
  if (selectDairyRecipe(kitchen) === null) {
    kitchen.churnTimer = 0;
    return false;
  }
  kitchen.churnTimer += dt;
  let batches = 0;
  while (batches < buildingsConfig.kitchen.maxRecipeBatches) {
    const recipe = selectDairyRecipe(kitchen);
    if (recipe === null) {
      kitchen.churnTimer = 0;
      break;
    }
    const duration = dairyDuration(recipe, derived);
    if (kitchen.churnTimer < duration) {
      break;
    }
    kitchen.churnTimer -= duration;
    churnRecipe(state, recipe, derived);
    batches += 1;
  }
  return true;
}

function kitchenRecipeRuns(
  state: GameState,
  canWork: boolean,
  dt: number,
): void {
  if (!canWork || !state.buildings.barnBuilt) {
    return;
  }
  const derived = getDerivedStats(state.upgrades);
  const kitchen = state.kitchen;

  runCookedEggs(state, derived, dt);

  // Bakery: mill wheat into flour, bake flour + rawEgg into bread.
  if (state.buildings.bakery) {
    runMill(state, derived, dt);
    runBake(state, derived, dt);
  } else {
    kitchen.flour = 0;
    kitchen.flourRotten = 0;
    kitchen.flourRotTimer = 0;
    kitchen.bread = 0;
    kitchen.breadRotten = 0;
    kitchen.breadRotTimer = 0;
    kitchen.millTimer = 0;
    kitchen.bakeTimer = 0;
  }

  // Dairy: churn milk into cheese and butter.
  if (state.buildings.dairy.built) {
    runChurn(state, derived, dt);
  } else {
    kitchen.churnTimer = 0;
  }
}

function updateKitchen(
  state: GameState,
  dt: number,
  nearKitchen: boolean,
): void {
  const cookEmployee = state.employees.autoCook;
  const cookAtWindow =
    state.buildings.barnBuilt &&
    state.automation.autoCook &&
    !state.accounting.payrollUnpaid &&
    cookEmployee !== undefined &&
    Math.hypot(
      cookEmployee.x - STATION_POINTS.kitchen.x,
      cookEmployee.z - STATION_POINTS.kitchen.z,
    ) <= 0.45;
  const canCook = nearKitchen || cookAtWindow;
  kitchenRecipeRuns(state, canCook, dt);
}

export { updateKitchen };
