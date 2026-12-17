import { getDerivedStats } from './config';
import type { GameState, MarketState, WorkerState } from './types';

function finishCustomer(
  state: GameState,
  market: MarketState,
  customerPause: number,
): void {
  market.customer.waiting = false;
  market.customer.remaining = 0;
  market.nextCustomerTimer = customerPause;
  state.stats.customersServed += 1;
}

function recordSale(
  state: GameState,
  count: number,
  unitPrice: number,
): number {
  const gained = count * unitPrice;
  state.coins += gained;
  state.stats.coinsEarned += gained;
  state.stats.eggsSold += count;
  return count;
}

interface Stock {
  raw: number;
  cooked: number;
}

function sellPortion(
  state: GameState,
  remaining: number,
  maxCount: number,
  stock: Stock,
): number {
  const derived = getDerivedStats(state.upgrades);
  let sold = 0;
  let needed = remaining;

  const cooked = Math.min(stock.cooked, needed, maxCount);
  if (cooked > 0) {
    stock.cooked -= cooked;
    needed -= cooked;
    sold += recordSale(state, cooked, derived.cookedPrice);
  }

  const rawSpace = maxCount - sold;
  if (rawSpace > 0 && needed > 0) {
    const raw = Math.min(stock.raw, needed, rawSpace);
    if (raw > 0) {
      stock.raw -= raw;
      sold += recordSale(state, raw, derived.rawPrice);
    }
  }

  return sold;
}

function applyStockToWorker(worker: WorkerState, stock: Stock): void {
  worker.carriedRaw = stock.raw;
  worker.carriedCooked = stock.cooked;
}

export function sellToCustomer(
  state: GameState,
  user: 'worker' | 'runner',
  maxToSell: number,
): boolean {
  const customer = state.market.customer;
  if (!customer.waiting || customer.remaining <= 0) {
    return false;
  }

  const stock: Stock =
    user === 'worker'
      ? {
          raw: state.worker.carriedRaw,
          cooked: state.worker.carriedCooked,
        }
      : { raw: state.kitchen.raw, cooked: state.kitchen.cooked };

  const sold = sellPortion(state, customer.remaining, maxToSell, stock);
  customer.remaining -= sold;

  if (user === 'worker') {
    applyStockToWorker(state.worker, stock);
  } else {
    state.kitchen.raw = stock.raw;
    state.kitchen.cooked = stock.cooked;
  }

  if (customer.remaining <= 0) {
    const derived = getDerivedStats(state.upgrades);
    finishCustomer(state, state.market, derived.customerPause);
  }

  return sold > 0;
}
