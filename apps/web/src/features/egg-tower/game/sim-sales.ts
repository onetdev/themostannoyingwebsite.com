import {
  FARM_LAYOUT,
  getDerivedStats,
  QUEUE_STAND,
  STAR_BONUS_MULTIPLIER,
} from './config';
import { applySaleProceeds, roundCurrency } from './economy';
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

interface SaleOptions {
  sources: Stock[];
  remaining: number;
  maxCount: number;
}

function takeFromSources({ sources, remaining, maxCount }: SaleOptions): {
  raw: number;
  cooked: number;
} {
  let sold = 0;
  let needed = remaining;
  let cookedTotal = 0;
  let rawTotal = 0;

  // Cooked eggs are worth more, so they are sold first across all stock.
  for (const source of sources) {
    if (sold >= maxCount || needed <= 0) {
      break;
    }
    const cooked = Math.min(source.cooked, needed, maxCount - sold);
    if (cooked > 0) {
      source.cooked -= cooked;
      needed -= cooked;
      sold += cooked;
      cookedTotal += cooked;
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
      sold += raw;
      rawTotal += raw;
    }
  }

  return { raw: rawTotal, cooked: cookedTotal };
}

function writeBackWorker(state: GameState, carried: Stock, stand: Stock) {
  state.worker.carriedRaw = carried.raw;
  state.worker.carriedCooked = carried.cooked;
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

function primaryStockFor(
  state: GameState,
  user: SellCustomerRequest['user'],
  stand: Stock,
): Stock {
  if (user === 'stand') {
    return { raw: stand.raw, cooked: stand.cooked };
  }
  return { raw: state.worker.carriedRaw, cooked: state.worker.carriedCooked };
}

function writeBackPrimary(
  state: GameState,
  user: SellCustomerRequest['user'],
  primary: Stock,
  stand: Stock,
): void {
  if (user === 'stand') {
    state.market.stand.raw = primary.raw;
    state.market.stand.cooked = primary.cooked;
    return;
  }
  writeBackWorker(state, primary, stand);
}

function sourcePointFor(
  state: GameState,
  user: SellCustomerRequest['user'],
  source: Vec2 | undefined,
): Vec2 {
  if (source) {
    return source;
  }
  if (user === 'stand') {
    return QUEUE_STAND;
  }
  return { x: state.worker.x, z: state.worker.z };
}

function emitSaleForBothSources(
  events: SimulationEvent[],
  options: {
    user: SellCustomerRequest['user'];
    primary: { before: Stock; after: Stock };
    stand: { before: Stock; after: Stock };
    sourcePoint: Vec2;
    salePoint: Vec2;
  },
): void {
  const { user, primary, stand, sourcePoint, salePoint } = options;
  emitSaleEvents({
    events,
    source: sourcePoint,
    before: primary.before,
    after: primary.after,
    market: salePoint,
  });
  if (user !== 'stand') {
    emitSaleEvents({
      events,
      source: QUEUE_STAND,
      before: stand.before,
      after: stand.after,
      market: salePoint,
    });
  }
}

export interface SellCustomerRequest {
  state: GameState;
  user: 'worker' | 'stand';
  maxToSell: number;
  events?: SimulationEvent[];
  source?: Vec2;
}

export function sellToCustomer({
  state,
  user,
  maxToSell,
  events = [],
  source,
}: SellCustomerRequest): boolean {
  const customer = getFrontCustomer(state.market);
  if (!customer || customer.remaining <= 0) {
    return false;
  }

  const derived = getDerivedStats(state.upgrades);
  // Rotten stock occupies capacity but is never sold.
  const stand: Stock = {
    raw: state.market.stand.raw,
    cooked: state.market.stand.cooked,
  };
  const primary = primaryStockFor(state, user, stand);
  const multiplier = customer.isStar ? STAR_BONUS_MULTIPLIER : 1;
  const primaryBefore = { raw: primary.raw, cooked: primary.cooked };
  const standBefore = { raw: stand.raw, cooked: stand.cooked };

  const sources = user === 'stand' ? [primary] : [primary, stand];
  const sold = takeFromSources({
    sources,
    remaining: customer.remaining,
    maxCount: maxToSell,
  });
  customer.remaining -= sold.raw + sold.cooked;
  writeBackPrimary(state, user, primary, stand);

  const count = sold.raw + sold.cooked;
  const location: Vec2 = { x: customer.x, z: customer.z };
  if (count > 0) {
    const gross = roundCurrency(
      (sold.raw * derived.rawPrice + sold.cooked * derived.cookedPrice) *
        multiplier,
    );
    state.stats.eggsSold += count;
    const proceeds = applySaleProceeds(state, gross);
    events.push({
      type: 'sale',
      gross: proceeds.gross,
      wallet: proceeds.wallet,
      garnish: proceeds.garnish,
      x: location.x,
      z: location.z,
    });
    for (const milestone of proceeds.milestones) {
      events.push({
        type: 'loan-milestone',
        offerId: milestone.offerId,
        milestoneId: milestone.milestoneId,
        remaining: proceeds.remaining,
      });
    }
  }

  emitSaleForBothSources(events, {
    user,
    primary: { before: primaryBefore, after: primary },
    stand: { before: standBefore, after: stand },
    sourcePoint: sourcePointFor(state, user, source),
    salePoint: {
      x: FARM_LAYOUT.market.x,
      z: FARM_LAYOUT.market.z + 0.7,
    },
  });

  if (customer.remaining <= 0) {
    finishCustomer(state, customer);
  }

  return count > 0;
}

/** The sales stand serves the front customer from its own stock. */
export function sellStandToCustomer(
  state: GameState,
  events: SimulationEvent[],
): boolean {
  const customer = getFrontCustomer(state.market);
  if (!customer || customer.remaining <= 0) {
    return false;
  }
  const stand = state.market.stand;
  if (stand.raw + stand.cooked <= 0) {
    return false;
  }
  return sellToCustomer({
    state,
    user: 'stand',
    maxToSell: customer.remaining,
    events,
    source: QUEUE_STAND,
  });
}
