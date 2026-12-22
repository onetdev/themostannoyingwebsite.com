import {
  BREAD_CAPACITY,
  DAIRY_FILL_INTERVAL,
  DAIRY_MAX_LEVEL,
  DAIRY_PRODUCT_CAPACITY,
  FLOUR_CAPACITY,
  type GameState,
  getDairyCapacity,
  getDerivedStats,
  MAX_COWS,
  MILK_INTERVAL_SECONDS,
} from '../../game';
import type { ProgressBarState } from '../core/progress';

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
  if (state.buildings.scythe) {
    return null;
  }
  const { handPickTarget, handPickTimer } = state.worker;
  if (handPickTarget < 0 || handPickTimer <= 0) {
    return null;
  }
  if (handPickTarget >= state.buildings.wheatField.length) {
    return null;
  }
  const derived = getDerivedStats(state.upgrades);
  return {
    ratio: clamp01(handPickTimer / Math.max(derived.handPickSeconds, 0.01)),
    target: handPickTarget,
  };
}

function getDairyCapacityForState(state: GameState): number {
  const dairy = state.buildings.dairy;
  const level = Math.min(
    DAIRY_MAX_LEVEL,
    Math.max(1, Math.floor(dairy.level || 1)),
  );
  return Math.max(MAX_COWS, getDairyCapacity(level));
}

/** Dairy cow milking fill: 0→1 over one milk interval; flashes full when full. */
export function getDairyMilkingStatus(state: GameState): WorldBarStatus {
  const dairy = state.buildings.dairy;
  if (!dairy.built) {
    return IDLE;
  }
  if (dairy.milk >= getDairyCapacityForState(state)) {
    return { ratio: 1, state: 'full' };
  }
  const cows = Math.max(0, Math.floor(dairy.cows));
  // Newer sim advances the timer by `dt * cows` against
  // `MILK_INTERVAL_SECONDS`; legacy farms without cows use the old fill
  // interval so the bar still reflects the legacy timer.
  const interval = cows > 0 ? MILK_INTERVAL_SECONDS : DAIRY_FILL_INTERVAL;
  const ratio = clamp01(dairy.fillTimer / interval);
  if (ratio <= 0 && cows <= 0) {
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
  if (!state.buildings.barnBuilt || !state.buildings.bakery) {
    return IDLE;
  }
  const kitchen = state.kitchen;
  if (kitchen.flour + kitchen.flourRotten >= FLOUR_CAPACITY) {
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
  if (!state.buildings.barnBuilt || !state.buildings.bakery) {
    return IDLE;
  }
  const kitchen = state.kitchen;
  if (kitchen.bread + kitchen.breadRotten >= BREAD_CAPACITY) {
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
  if (!state.buildings.dairy.built) {
    return IDLE;
  }
  const kitchen = state.kitchen;
  const cheeseRoom =
    DAIRY_PRODUCT_CAPACITY - (kitchen.cheese + kitchen.cheeseRotten);
  const butterRoom =
    DAIRY_PRODUCT_CAPACITY - (kitchen.butter + kitchen.butterRotten);
  if (cheeseRoom <= 0 && butterRoom <= 0) {
    return { ratio: 1, state: 'full' };
  }
  const canCheese = kitchen.milk >= 2 && cheeseRoom > 0;
  const canButter = kitchen.milk >= 1 && butterRoom > 0;
  if (!canCheese && !canButter) {
    return IDLE;
  }
  const derived = getDerivedStats(state.upgrades);
  const duration = canCheese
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
  const derived = getDerivedStats(state.upgrades);
  return {
    mill: getMillStatus(state, derived.millDuration),
    bake: getBakeStatus(state, derived.bakeDuration),
    churn: getChurnStatus(state),
  };
}
