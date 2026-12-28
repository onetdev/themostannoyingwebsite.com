import { economyConfig } from '#/config';
export interface RotResult {
  fresh: number;
  rotten: number;
  timer: number;
  rotted: number;
}

/**
 * Ages a fresh stock: every `economyConfig.rot.eggSeconds` one fresh unit turns rotten.
 * Empty stocks reset their timer so a new batch starts fresh.
 */
export function stepRot(
  fresh: number,
  rotten: number,
  timer: number,
  dt: number,
): RotResult {
  if (fresh <= 0) {
    return { fresh, rotten, timer: 0, rotted: 0 };
  }
  let nextFresh = fresh;
  let nextRotten = rotten;
  let nextTimer = Math.max(0, timer) + dt;
  let rotted = 0;

  while (nextTimer >= economyConfig.rot.eggSeconds && nextFresh > 0) {
    nextTimer -= economyConfig.rot.eggSeconds;
    nextFresh -= 1;
    nextRotten += 1;
    rotted += 1;
  }
  if (nextFresh <= 0) {
    nextTimer = 0;
  }
  return { fresh: nextFresh, rotten: nextRotten, timer: nextTimer, rotted };
}

export interface CarriedEggs {
  carriedRaw: number;
  carriedCooked: number;
  carriedRotten: number;
  carriedRotTimer: number;
}

/**
 * Ages a carried egg pile: raw eggs spoil first, then cooked, and spoiled eggs
 * move to the carried rotten count. Returns how many eggs rotted.
 */
export function ageCarriedEggs(
  carry: CarriedEggs,
  dt: number,
  rotMultiplier = 1,
): number {
  const result = stepRot(
    carry.carriedRaw + carry.carriedCooked,
    carry.carriedRotten,
    carry.carriedRotTimer,
    dt * rotMultiplier,
  );
  if (result.rotted <= 0) {
    carry.carriedRotTimer = result.timer;
    return 0;
  }
  let spoil = result.rotted;
  const rawSpoil = Math.min(carry.carriedRaw, spoil);
  carry.carriedRaw -= rawSpoil;
  spoil -= rawSpoil;
  if (spoil > 0) {
    carry.carriedCooked = Math.max(0, carry.carriedCooked - spoil);
  }
  carry.carriedRotten += result.rotted;
  carry.carriedRotTimer = result.timer;
  return result.rotted;
}

export interface StockPair {
  raw: number;
  cooked: number;
  rawRotten: number;
  cookedRotten: number;
  rawRotTimer: number;
  cookedRotTimer: number;
}

export interface StockPairRot {
  raw: number;
  cooked: number;
  rawRotten: number;
  cookedRotten: number;
  rawRotTimer: number;
  cookedRotTimer: number;
  rotted: number;
}

/** Ages separate raw and cooked stocks with their own rot timers. */
export function stepStockPairRot(stock: StockPair, dt: number): StockPairRot {
  const raw = stepRot(stock.raw, stock.rawRotten, stock.rawRotTimer, dt);
  const cooked = stepRot(
    stock.cooked,
    stock.cookedRotten,
    stock.cookedRotTimer,
    dt,
  );
  return {
    raw: raw.fresh,
    cooked: cooked.fresh,
    rawRotten: raw.rotten,
    cookedRotten: cooked.rotten,
    rawRotTimer: raw.timer,
    cookedRotTimer: cooked.timer,
    rotted: raw.rotted + cooked.rotted,
  };
}
