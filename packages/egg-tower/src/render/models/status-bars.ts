import { buildingsConfig, productionConfig } from '#/config';
import type { GameState } from '#/game';
import {
  getBreadCapacity,
  getDerivedStats,
  getMilkStorageCapacity,
} from '#/game/derived-stats';
import { selectDairyRecipe } from '#/game/sim/sim-cold-cellar';
import type { ProgressBarState } from '#/render/core/progress';

/**
 * Pure status computations for the world progress bars. Kept free of three.js
 * so the thresholds, fill ratios and idle/full transitions can be unit tested
 * without a scene.
 */

export interface WorldBarStatus {
  ratio: number;
  state: ProgressBarState;
}

const IDLE: WorldBarStatus = { ratio: 0, state: 'idle' };

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export interface WheatHandPickStatus {
  /** 0..1 fill ratio of the hand-pick hold. */
  ratio: number;
  /** Wheat clump index currently being picked. */
  target: number;
}

/** Hand-pick hold progress while the worker is picking wheat without a scythe. */
export function getWheatHandPickStatus(
  state: GameState,
): WheatHandPickStatus | null {
  if (state.purchases.scythe >= 1) {
    return null;
  }
  const { handPickTarget, handPickTimer } = state.worker;
  if (handPickTarget < 0 || handPickTimer <= 0) {
    return null;
  }
  if (handPickTarget >= state.buildings.wheatField.length) {
    return null;
  }
  const derived = getDerivedStats(state.purchases);
  return {
    ratio: clamp01(handPickTimer / Math.max(derived.handPickSeconds, 0.01)),
    target: handPickTarget,
  };
}

/** Cattle-area milk capacity from the cattle-area flag and milk-storage tiers. */
function getDairyCapacityForState(state: GameState): number {
  return getMilkStorageCapacity(state.purchases);
}

/**
 * Cattle milking fill: 0→1 over one milk interval, flashing full at the milk
 * storage capacity. Mirrors `updateDairy`: no cows or an empty silo pauses the
 * bar, and a full pasture holds it at 100%.
 */
export function getDairyMilkingStatus(state: GameState): WorldBarStatus {
  const dairy = state.buildings.dairy;
  if (state.purchases['cattle-area'] < 1) {
    return IDLE;
  }
  if (dairy.milk >= getDairyCapacityForState(state)) {
    return { ratio: 1, state: 'full' };
  }
  const cows = Math.max(0, Math.floor(dairy.cows));
  if (cows <= 0) {
    return IDLE;
  }
  const silo = state.buildings.silo;
  if (silo.wheat <= 0) {
    return IDLE;
  }
  const ratio = clamp01(
    dairy.fillTimer / buildingsConfig.dairy.milkIntervalSeconds,
  );
  if (ratio <= 0) {
    return IDLE;
  }
  return { ratio, state: 'progress' };
}

export interface ProcessingBarStatuses {
  mill: WorldBarStatus;
  bake: WorldBarStatus;
  churn: WorldBarStatus;
}

function getMillStatus(state: GameState, millDuration: number): WorldBarStatus {
  if (state.purchases.barn < 1 || state.purchases.bakery < 1) {
    return IDLE;
  }
  const kitchen = state.kitchen;
  if (kitchen.flour + kitchen.flourRotten >= productionConfig.flourCapacity) {
    return { ratio: 1, state: 'full' };
  }
  if (state.buildings.silo.wheat < 1) {
    return IDLE;
  }
  return {
    ratio: clamp01(kitchen.millTimer / Math.max(millDuration, 0.01)),
    state: 'progress',
  };
}

function getBakeStatus(state: GameState, bakeDuration: number): WorldBarStatus {
  if (state.purchases.barn < 1 || state.purchases.bakery < 1) {
    return IDLE;
  }
  const kitchen = state.kitchen;
  if (
    kitchen.bread + kitchen.breadRotten >=
    getBreadCapacity(state.purchases)
  ) {
    return { ratio: 1, state: 'full' };
  }
  if (kitchen.flour < 1 || kitchen.raw < 1) {
    return IDLE;
  }
  return {
    ratio: clamp01(kitchen.bakeTimer / Math.max(bakeDuration, 0.01)),
    state: 'progress',
  };
}

function getChurnStatus(state: GameState): WorldBarStatus {
  if (state.purchases['cold-cellar'] < 1) {
    return IDLE;
  }
  const kitchen = state.kitchen;
  const recipe = selectDairyRecipe(kitchen);
  if (recipe === null) {
    const cheeseRoom =
      buildingsConfig.dairy.productCapacity -
      (kitchen.cheese + kitchen.cheeseRotten);
    const butterRoom =
      buildingsConfig.dairy.productCapacity -
      (kitchen.butter + kitchen.butterRotten);
    return cheeseRoom <= 0 && butterRoom <= 0
      ? { ratio: 1, state: 'full' }
      : IDLE;
  }
  const derived = getDerivedStats(state.purchases);
  const duration =
    recipe === 'cheese'
      ? derived.cheeseChurnDuration
      : derived.butterChurnDuration;
  return {
    ratio: clamp01(kitchen.churnTimer / Math.max(duration, 0.01)),
    state: 'progress',
  };
}

/** Bakery mill/bake and dairy churn processing bars. */
export function getProcessingBarStatuses(
  state: GameState,
): ProcessingBarStatuses {
  const derived = getDerivedStats(state.purchases);
  return {
    mill: getMillStatus(state, derived.millDuration),
    bake: getBakeStatus(state, derived.bakeDuration),
    churn: getChurnStatus(state),
  };
}
