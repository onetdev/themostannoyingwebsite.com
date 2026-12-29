import {
  getCoopEggCapacityForBuildings,
  getDerivedStats,
  getDerivedStatsForState,
  getTrashCapacity,
} from '#/game/derived-stats';
import type { CoopState, GameState } from '#/game/types';
import { ageCarriedEggs, stepRot, stepStockPairRot } from './rot';

function updateCarryRot(
  state: GameState,
  dt: number,
  rotMultiplier: number,
): void {
  const rotted = ageCarriedEggs(state.worker, dt, rotMultiplier);
  state.stats.eggsRotten += rotted;
}

function updateCoopRot(
  state: GameState,
  coop: CoopState,
  dt: number,
  rotMultiplier: number,
): void {
  const capacity = getCoopEggCapacityForBuildings(state.buildings);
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

/**
 * Trash bin capacity in trash units. The `trash` upgrade track is canonical
 * (`upgrades.trash`), with the persisted `buildings.trash.level` as a floor so
 * both the pad purchase and a saved bin level agree.
 */
export function trashCapacity(state: GameState): number {
  const level = Math.max(
    1,
    Math.floor(state.upgrades.trash),
    Math.floor(state.buildings.trash.level),
  );
  return getTrashCapacity(level);
}

/**
 * Room left in the trash bin. A full bin rejects disposal until a pickup-truck
 * visit empties it.
 */
export function trashRoom(state: GameState): number {
  const capacity = trashCapacity(state);
  return Math.max(0, capacity - Math.floor(state.buildings.trash.units));
}

/** True when the bin cannot hold another trash unit. */
export function trashBinFull(state: GameState): boolean {
  return trashRoom(state) <= 0;
}

/** Empties the bin (called by pickup-truck visits). */
export function emptyTrashBin(state: GameState): number {
  const units = Math.floor(state.buildings.trash.units);
  state.buildings.trash.units = 0;
  return units;
}

/**
 * Deposits up to `units` rotten items into the bin, returning how many fit.
 * One unit is one rotten egg or one spoiled specialty good.
 */
export function depositTrashUnits(state: GameState, units: number): number {
  const placed = Math.min(Math.floor(units), trashRoom(state));
  if (placed <= 0) {
    return 0;
  }
  state.buildings.trash.units += placed;
  return placed;
}

/**
 * Moves rotten stock into the trash bin while it has room. Eggs are emptied
 * first, then specialty goods; whatever the bin cannot hold stays put for a
 * later trip (or a truck visit that empties the bin).
 */
export function discardStockRotten(
  state: GameState,
  stock: RottableStock,
): number {
  let room = trashRoom(state);
  if (room <= 0) {
    return 0;
  }
  let eggsTrashed = 0;
  let goodsTrashed = 0;

  const takeFrom = (count: number): number => {
    const take = Math.min(Math.floor(count), room);
    room -= take;
    return take;
  };

  const eggTake = takeFrom(stock.rawRotten) + takeFrom(stock.cookedRotten);
  if (eggTake > 0) {
    eggsTrashed = eggTake;
    // Drain the egg piles the take came from.
    let remaining = eggTake;
    const rawTake = Math.min(Math.floor(stock.rawRotten), remaining);
    stock.rawRotten -= rawTake;
    remaining -= rawTake;
    stock.cookedRotten = Math.max(0, stock.cookedRotten - remaining);
    if (stock.rawRotten <= 0) {
      stock.rawRotTimer = 0;
    }
    if (stock.cookedRotten <= 0) {
      stock.cookedRotTimer = 0;
    }
  }

  for (const key of ROTTEN_PRODUCT_KEYS) {
    const count = Math.floor(stock[key] ?? 0);
    if (count <= 0) {
      continue;
    }
    const take = takeFrom(count);
    if (take <= 0) {
      break;
    }
    stock[key] = count - take;
    goodsTrashed += take;
  }

  const total = eggsTrashed + goodsTrashed;
  if (total <= 0) {
    return 0;
  }
  // Reset rot timers only for piles the trip emptied.
  clearOptionalStockKeys(
    stock,
    ROT_TIMER_PRODUCT_KEYS.filter((timerKey) => {
      const rottenKey = timerKey.replace(
        'RotTimer',
        'Rotten',
      ) as keyof RottableStock;
      return (stock[rottenKey] ?? 0) <= 0;
    }),
  );
  depositTrashUnits(state, total);
  state.stats.eggsTrashed += eggsTrashed;
  state.stats.goodsTrashed += goodsTrashed;
  return total;
}
export function updateRottenEggs(state: GameState, dt: number): void {
  const derived = getDerivedStatsForState(state);
  for (const coop of state.coops) {
    if (!coop.unlocked) {
      continue;
    }
    updateCoopRot(state, coop, dt, derived.rotMultiplier);
  }
  updateStockRot(state, dt, derived.rotMultiplier);
  updateCarryRot(state, dt, derived.rotMultiplier);
}
