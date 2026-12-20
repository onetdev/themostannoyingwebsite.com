import {
  CORNBREAD_CAPACITY,
  CORNMEAL_CAPACITY,
  DAIRY_PRODUCT_CAPACITY,
  DAY_SECONDS,
  getDerivedStats,
  STATION_POINTS,
} from '../config';
import { getPayrollPerMinute, roundCurrency } from '../economy';
import { getKitchenRotten } from '../economy/goods';
import type { GameState } from '../types';

function kitchenRecipeRuns(
  state: GameState,
  canWork: boolean,
  dt: number,
): { cooking: boolean } {
  if (!canWork || !state.buildings.barnBuilt) {
    return { cooking: false };
  }
  const derived = getDerivedStats(state.upgrades);
  const kitchen = state.kitchen;
  let anyCooking = false;

  // Classic cooked-egg recipe.
  const hasEggRoom =
    kitchen.cooked + kitchen.cookedRotten < derived.kitchenCookedCapacity;
  if (kitchen.raw > 0 && hasEggRoom) {
    anyCooking = true;
    kitchen.cookTimer += dt;
    let batches = 0;
    while (
      kitchen.cookTimer >= derived.cookDuration &&
      kitchen.raw > 0 &&
      kitchen.cooked + kitchen.cookedRotten < derived.kitchenCookedCapacity &&
      batches < 8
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
  } else {
    kitchen.cookTimer = 0;
  }

  // Bakery: mill corn into cornmeal, bake cornmeal + rawEgg into cornbread.
  if (state.buildings.bakery) {
    const cornmealRoom =
      CORNMEAL_CAPACITY -
      (kitchen.cornmeal + getKitchenRotten(kitchen, 'cornmeal'));
    if (cornmealRoom > 0 && state.buildings.silo.corn >= 1) {
      anyCooking = true;
      kitchen.millTimer += dt;
      while (
        kitchen.millTimer >= derived.millDuration &&
        state.buildings.silo.corn >= 1 &&
        kitchen.cornmeal + kitchen.cornmealRotten < CORNMEAL_CAPACITY
      ) {
        kitchen.millTimer -= derived.millDuration;
        state.buildings.silo.corn -= 1;
        kitchen.cornmeal += 1;
      }
    }
    const breadRoom =
      CORNBREAD_CAPACITY - (kitchen.cornbread + kitchen.cornbreadRotten);
    if (kitchen.cornmeal >= 1 && kitchen.raw >= 1 && breadRoom > 0) {
      anyCooking = true;
      kitchen.bakeTimer += dt;
      while (
        kitchen.bakeTimer >= derived.bakeDuration &&
        kitchen.cornmeal >= 1 &&
        kitchen.raw >= 1 &&
        kitchen.cornbread + kitchen.cornbreadRotten < CORNBREAD_CAPACITY
      ) {
        kitchen.bakeTimer -= derived.bakeDuration;
        const breadCount = 1 + derived.bakeryBatch;
        const breadMake = Math.min(
          breadCount,
          kitchen.cornmeal,
          kitchen.raw,
          CORNBREAD_CAPACITY - (kitchen.cornbread + kitchen.cornbreadRotten),
        );
        if (breadMake <= 0) {
          break;
        }
        kitchen.cornmeal -= breadMake;
        kitchen.raw -= breadMake;
        kitchen.cornbread += breadMake;
        state.stats.cornbreadBaked += breadMake;
      }
    } else if (kitchen.cornmeal < 1 || kitchen.raw < 1) {
      kitchen.bakeTimer = Math.max(0, kitchen.bakeTimer - dt * 0);
    }
  } else {
    kitchen.cornmeal = 0;
    kitchen.cornmealRotten = 0;
    kitchen.cornbread = 0;
    kitchen.cornbreadRotten = 0;
  }

  // Dairy: churn milk into cheese and butter.
  if (state.buildings.dairy.built) {
    const hasMilkRoom =
      kitchen.milk + kitchen.milkRotten < DAIRY_PRODUCT_CAPACITY;
    const cheeseRoom =
      kitchen.cheese + kitchen.cheeseRotten < DAIRY_PRODUCT_CAPACITY;
    const butterRoom =
      kitchen.butter + kitchen.butterRotten < DAIRY_PRODUCT_CAPACITY;
    if (
      (kitchen.milk >= 1 && butterRoom) ||
      (kitchen.milk >= 2 && cheeseRoom)
    ) {
      anyCooking = true;
      kitchen.churnTimer += dt;
      let runs = 0;
      while (kitchen.churnTimer >= derived.churnDuration && runs < 8) {
        const cheeseMake = Math.min(
          1 + derived.dairyBatch,
          Math.floor(kitchen.milk / 2),
          DAIRY_PRODUCT_CAPACITY - (kitchen.cheese + kitchen.cheeseRotten),
        );
        if (cheeseMake > 0) {
          kitchen.churnTimer -= derived.churnDuration;
          kitchen.milk -= cheeseMake * 2;
          kitchen.cheese += cheeseMake;
          state.stats.cheeseMade += cheeseMake;
        } else {
          const butterMake = Math.min(
            1 + derived.dairyBatch,
            kitchen.milk,
            DAIRY_PRODUCT_CAPACITY - (kitchen.butter + kitchen.butterRotten),
          );
          if (butterMake <= 0) {
            break;
          }
          kitchen.churnTimer -= derived.churnDuration;
          kitchen.milk -= butterMake;
          kitchen.butter += butterMake;
          state.stats.butterMade += butterMake;
        }
        runs += 1;
      }
    } else {
      kitchen.churnTimer = 0;
    }
    void hasMilkRoom;
  }

  return { cooking: anyCooking };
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

function applyOperatingCosts(state: GameState, dt: number): void {
  state.accounting.timer += dt;
  if (state.accounting.timer < DAY_SECONDS) {
    return;
  }
  state.accounting.timer -= DAY_SECONDS;

  // Wages are the only daily cash cost; hens eat corn from the silo instead.
  const payroll = roundCurrency(getPayrollPerMinute(state));
  const payrollUnpaid = state.coins < payroll;
  state.coins = roundCurrency(state.coins - payroll);
  if (state.coins < 0) {
    state.accounting.payrollUnpaid = payrollUnpaid;
    state.accounting.negativeStreak = Math.min(
      3,
      state.accounting.negativeStreak + 1,
    );
    if (state.accounting.negativeStreak >= 3 && !state.cheats.godMode) {
      state.gameOver = true;
    }
  } else {
    state.accounting.negativeStreak = 0;
    state.accounting.payrollUnpaid = false;
  }
}

export { applyOperatingCosts, updateKitchen };
