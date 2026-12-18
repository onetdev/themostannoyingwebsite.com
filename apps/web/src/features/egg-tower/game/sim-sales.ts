import {
  FARM_LAYOUT,
  getDerivedStats,
  QUEUE_STAND,
  STAR_BONUS_MULTIPLIER,
} from './config';
import { getFrontCustomer } from './sim-customers';
import type { CustomerState, GameState, SimulationEvent, Vec2 } from './types';

interface Stock {
  raw: number;
  cooked: number;
}

function finishCustomer(state: GameState, customer: CustomerState): void {
  customer.phase = 'leaving';
  customer.remaining = 0;
  customer.served = true;
  customer.leaveReason = 'served';
  state.stats.customersServed += 1;
}

function recordSale(
  state: GameState,
  count: number,
  unitPrice: number,
  multiplier: number,
): number {
  const gained = count * unitPrice * multiplier;
  state.coins += gained;
  state.stats.coinsEarned += gained;
  state.stats.eggsSold += count;
  return count;
}

interface SaleOptions {
  sources: Stock[];
  remaining: number;
  maxCount: number;
  multiplier: number;
}

function sellFromSources(
  state: GameState,
  { sources, remaining, maxCount, multiplier }: SaleOptions,
): number {
  const derived = getDerivedStats(state.upgrades);
  let sold = 0;
  let needed = remaining;

  // Cooked eggs are worth more, so they are sold first across all stock.
  for (const source of sources) {
    if (sold >= maxCount || needed <= 0) {
      break;
    }
    const cooked = Math.min(source.cooked, needed, maxCount - sold);
    if (cooked > 0) {
      source.cooked -= cooked;
      needed -= cooked;
      sold += recordSale(state, cooked, derived.cookedPrice, multiplier);
    }
  }

  for (const source of sources) {
    if (sold >= maxCount || needed <= 0) {
      break;
    }
    const raw = Math.min(source.raw, needed, maxCount - sold);
    if (raw > 0) {
      source.raw -= raw;
      needed -= raw;
      sold += recordSale(state, raw, derived.rawPrice, multiplier);
    }
  }

  return sold;
}

function writeBackWorker(state: GameState, carried: Stock, stand: Stock) {
  state.worker.carriedRaw = carried.raw;
  state.worker.carriedCooked = carried.cooked;
  state.market.stand.raw = stand.raw;
  state.market.stand.cooked = stand.cooked;
}

function writeBackKitchen(state: GameState, kitchen: Stock, stand: Stock) {
  state.kitchen.raw = kitchen.raw;
  state.kitchen.cooked = kitchen.cooked;
  state.market.stand.raw = stand.raw;
  state.market.stand.cooked = stand.cooked;
}

interface TransferEmit {
  events: SimulationEvent[];
  source: Vec2;
  before: Stock;
  after: Stock;
  market: Vec2;
}

function emitSaleEvents({
  events,
  source,
  before,
  after,
  market,
}: TransferEmit): void {
  const raw = before.raw - after.raw;
  const cooked = before.cooked - after.cooked;
  if (raw > 0) {
    events.push({
      type: 'egg-transfer',
      from: source,
      to: market,
      toTarget: 'market',
      count: raw,
      cooked: false,
    });
  }
  if (cooked > 0) {
    events.push({
      type: 'egg-transfer',
      from: source,
      to: market,
      toTarget: 'market',
      count: cooked,
      cooked: true,
    });
  }
}

export function sellToCustomer(
  state: GameState,
  user: 'worker' | 'runner',
  maxToSell: number,
  events: SimulationEvent[] = [],
): boolean {
  const customer = getFrontCustomer(state.market);
  if (!customer || customer.remaining <= 0) {
    return false;
  }

  const stand: Stock = {
    raw: state.market.stand.raw,
    cooked: state.market.stand.cooked,
  };
  const primary: Stock =
    user === 'worker'
      ? {
          raw: state.worker.carriedRaw,
          cooked: state.worker.carriedCooked,
        }
      : { raw: state.kitchen.raw, cooked: state.kitchen.cooked };
  const multiplier = customer.isStar ? STAR_BONUS_MULTIPLIER : 1;
  const primaryBefore = { raw: primary.raw, cooked: primary.cooked };
  const standBefore = { raw: stand.raw, cooked: stand.cooked };

  const sold = sellFromSources(state, {
    sources: [primary, stand],
    remaining: customer.remaining,
    maxCount: maxToSell,
    multiplier,
  });
  customer.remaining -= sold;

  if (user === 'worker') {
    writeBackWorker(state, primary, stand);
  } else {
    writeBackKitchen(state, primary, stand);
  }

  const marketPoint: Vec2 = {
    x: FARM_LAYOUT.market.x,
    z: FARM_LAYOUT.market.z + 0.7,
  };
  const source: Vec2 =
    user === 'runner'
      ? FARM_LAYOUT.kitchen
      : { x: state.worker.x, z: state.worker.z };
  emitSaleEvents({
    events,
    source,
    before: primaryBefore,
    after: primary,
    market: marketPoint,
  });
  emitSaleEvents({
    events,
    source: QUEUE_STAND,
    before: standBefore,
    after: stand,
    market: marketPoint,
  });

  if (customer.remaining <= 0) {
    finishCustomer(state, customer);
  }

  return sold > 0;
}
