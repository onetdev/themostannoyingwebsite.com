import { getCoopEggCapacity, getDerivedStats } from '../config';
import type { CoopState, GameState } from '../types';
import { stepRot, stepStockPairRot } from './rot';

function updateCarryRot(
  state: GameState,
  dt: number,
  rotMultiplier: number,
): void {
  const worker = state.worker;
  const result = stepRot(
    worker.carriedRaw + worker.carriedCooked,
    worker.carriedRotten,
    worker.carriedRotTimer,
    dt * rotMultiplier,
  );
  if (result.rotted <= 0) {
    worker.carriedRotTimer = result.timer;
    return;
  }
  let spoil = result.rotted;
  const rawSpoil = Math.min(worker.carriedRaw, spoil);
  worker.carriedRaw -= rawSpoil;
  spoil -= rawSpoil;
  if (spoil > 0) {
    worker.carriedCooked = Math.max(0, worker.carriedCooked - spoil);
  }
  worker.carriedRotten += result.rotted;
  worker.carriedRotTimer = result.timer;
  state.stats.eggsRotten += result.rotted;
}

function updateCoopRot(
  state: GameState,
  coop: CoopState,
  dt: number,
  rotMultiplier: number,
): void {
  const capacity = getCoopEggCapacity(coop.storageLevel);
  const result = stepRot(
    coop.eggs,
    coop.rotten,
    coop.rotTimer,
    dt * rotMultiplier,
  );
  coop.eggs = result.fresh;
  coop.rotten = result.rotten;
  coop.rotTimer = result.timer;
  state.stats.eggsRotten += result.rotted;
  if (coop.eggs + coop.rotten > capacity) {
    coop.rotten = Math.max(0, capacity - coop.eggs);
  }
}

function updateStockRot(
  state: GameState,
  dt: number,
  rotMultiplier: number,
): void {
  const derived = getDerivedStats(state.upgrades);
  const scaledDt = dt * rotMultiplier;
  const kitchen = stepStockPairRot(
    {
      raw: state.kitchen.raw,
      cooked: state.kitchen.cooked,
      rawRotten: state.kitchen.rawRotten,
      cookedRotten: state.kitchen.cookedRotten,
      rawRotTimer: state.kitchen.rawRotTimer,
      cookedRotTimer: state.kitchen.cookedRotTimer,
    },
    scaledDt,
  );
  state.kitchen.raw = kitchen.raw;
  state.kitchen.cooked = kitchen.cooked;
  state.kitchen.rawRotten = kitchen.rawRotten;
  state.kitchen.cookedRotten = kitchen.cookedRotten;
  state.kitchen.rawRotTimer = kitchen.rawRotTimer;
  state.kitchen.cookedRotTimer = kitchen.cookedRotTimer;
  state.stats.eggsRotten += kitchen.rotted;
  // Keep storage capacity honest if a hand-edited save overfilled it.
  if (
    state.kitchen.raw + state.kitchen.rawRotten >
    derived.kitchenRawCapacity
  ) {
    state.kitchen.rawRotten = Math.max(
      0,
      derived.kitchenRawCapacity - state.kitchen.raw,
    );
  }
  if (
    state.kitchen.cooked + state.kitchen.cookedRotten >
    derived.kitchenCookedCapacity
  ) {
    state.kitchen.cookedRotten = Math.max(
      0,
      derived.kitchenCookedCapacity - state.kitchen.cooked,
    );
  }

  const stand = stepStockPairRot(
    {
      raw: state.market.stand.raw,
      cooked: state.market.stand.cooked,
      rawRotten: state.market.stand.rawRotten,
      cookedRotten: state.market.stand.cookedRotten,
      rawRotTimer: state.market.stand.rawRotTimer,
      cookedRotTimer: state.market.stand.cookedRotTimer,
    },
    scaledDt,
  );
  state.market.stand.raw = stand.raw;
  state.market.stand.cooked = stand.cooked;
  state.market.stand.rawRotten = stand.rawRotten;
  state.market.stand.cookedRotten = stand.cookedRotten;
  state.market.stand.rawRotTimer = stand.rawRotTimer;
  state.market.stand.cookedRotTimer = stand.cookedRotTimer;
  state.stats.eggsRotten += stand.rotted;

  // Rot specialty goods too (bakery/dairy).
  const rotKitchenProduct = (
    freshKey: 'flour' | 'bread' | 'milk' | 'cheese' | 'butter',
    rottenKey:
      | 'flourRotten'
      | 'breadRotten'
      | 'milkRotten'
      | 'cheeseRotten'
      | 'butterRotten',
    timerKey:
      | 'flourRotTimer'
      | 'breadRotTimer'
      | 'milkRotTimer'
      | 'cheeseRotTimer'
      | 'butterRotTimer',
  ) => {
    const result = stepRot(
      state.kitchen[freshKey],
      state.kitchen[rottenKey],
      state.kitchen[timerKey],
      scaledDt,
    );
    state.kitchen[freshKey] = result.fresh;
    state.kitchen[rottenKey] = result.rotten;
    state.kitchen[timerKey] = result.timer;
    if (result.rotted > 0) {
      state.stats.goodsRotten += result.rotted;
    }
  };
  rotKitchenProduct('flour', 'flourRotten', 'flourRotTimer');
  rotKitchenProduct('bread', 'breadRotten', 'breadRotTimer');
  rotKitchenProduct('milk', 'milkRotten', 'milkRotTimer');
  rotKitchenProduct('cheese', 'cheeseRotten', 'cheeseRotTimer');
  rotKitchenProduct('butter', 'butterRotten', 'butterRotTimer');

  const rotStandProduct = (
    freshKey: 'bread' | 'milk' | 'cheese' | 'butter',
    rottenKey: 'breadRotten' | 'milkRotten' | 'cheeseRotten' | 'butterRotten',
    timerKey:
      | 'breadRotTimer'
      | 'milkRotTimer'
      | 'cheeseRotTimer'
      | 'butterRotTimer',
  ) => {
    const result = stepRot(
      state.market.stand[freshKey],
      state.market.stand[rottenKey],
      state.market.stand[timerKey],
      scaledDt,
    );
    state.market.stand[freshKey] = result.fresh;
    state.market.stand[rottenKey] = result.rotten;
    state.market.stand[timerKey] = result.timer;
    if (result.rotted > 0) {
      state.stats.goodsRotten += result.rotted;
    }
  };
  rotStandProduct('bread', 'breadRotten', 'breadRotTimer');
  rotStandProduct('milk', 'milkRotten', 'milkRotTimer');
  rotStandProduct('cheese', 'cheeseRotten', 'cheeseRotTimer');
  rotStandProduct('butter', 'butterRotten', 'butterRotTimer');
}

export interface RottableStock {
  rawRotten: number;
  cookedRotten: number;
  rawRotTimer: number;
  cookedRotTimer: number;
  flourRotten?: number;
  breadRotten?: number;
  cheeseRotten?: number;
  butterRotten?: number;
  milkRotten?: number;
  flourRotTimer?: number;
  breadRotTimer?: number;
  cheeseRotTimer?: number;
  butterRotTimer?: number;
  milkRotTimer?: number;
}

const ROTTEN_PRODUCT_KEYS = [
  'flourRotten',
  'breadRotten',
  'cheeseRotten',
  'butterRotten',
  'milkRotten',
] as const;

const ROT_TIMER_PRODUCT_KEYS = [
  'flourRotTimer',
  'breadRotTimer',
  'cheeseRotTimer',
  'butterRotTimer',
  'milkRotTimer',
] as const;

function clearOptionalStockKeys(
  stock: RottableStock,
  keys: readonly (keyof RottableStock)[],
): void {
  for (const key of keys) {
    if (stock[key] !== undefined) {
      stock[key] = 0;
    }
  }
}

export function discardStockRotten(
  state: GameState,
  stock: RottableStock,
): number {
  const extra = ROTTEN_PRODUCT_KEYS.reduce(
    (total, key) => total + Math.floor(stock[key] ?? 0),
    0,
  );
  const trashedEggs = Math.floor(stock.rawRotten + stock.cookedRotten);
  const trashed = trashedEggs + extra;
  if (trashed <= 0) {
    return 0;
  }
  stock.rawRotten = 0;
  stock.cookedRotten = 0;
  stock.rawRotTimer = 0;
  stock.cookedRotTimer = 0;
  clearOptionalStockKeys(stock, ROTTEN_PRODUCT_KEYS);
  clearOptionalStockKeys(stock, ROT_TIMER_PRODUCT_KEYS);
  state.stats.eggsTrashed += trashedEggs;
  state.stats.goodsTrashed += extra;
  return trashed;
}
export function updateRottenEggs(state: GameState, dt: number): void {
  const derived = getDerivedStats(state.upgrades);
  for (const coop of state.coops) {
    if (!coop.unlocked) {
      continue;
    }
    updateCoopRot(state, coop, dt, derived.rotMultiplier);
  }
  updateStockRot(state, dt, derived.rotMultiplier);
  updateCarryRot(state, dt, derived.rotMultiplier);
}
