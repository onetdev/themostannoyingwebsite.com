import {
  FARM_LAYOUT,
  getDerivedStats,
  QUEUE_STAND,
  STAR_BONUS_MULTIPLIER,
} from './config';
import { applySaleProceeds, roundCurrency } from './economy';
import { getFrontCustomer } from './sim-customers';
import type {
  CustomerState,
  EmployeeState,
  GameState,
  SimulationEvent,
  Vec2,
} from './types';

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

export interface SellCustomerRequest {
  state: GameState;
  user: 'worker' | 'runner';
  maxToSell: number;
  events?: SimulationEvent[];
  employee?: EmployeeState;
  source?: Vec2;
}

export function sellToCustomer({
  state,
  user,
  maxToSell,
  events = [],
  employee,
  source,
}: SellCustomerRequest): boolean {
  const customer = getFrontCustomer(state.market);
  if (!customer || customer.remaining <= 0) {
    return false;
  }

  const derived = getDerivedStats(state.upgrades);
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
      : employee
        ? { raw: employee.carriedRaw, cooked: employee.carriedCooked }
        : { raw: state.kitchen.raw, cooked: state.kitchen.cooked };
  const multiplier = customer.isStar ? STAR_BONUS_MULTIPLIER : 1;
  const primaryBefore = { raw: primary.raw, cooked: primary.cooked };
  const standBefore = { raw: stand.raw, cooked: stand.cooked };

  const sold = takeFromSources({
    sources: [primary, stand],
    remaining: customer.remaining,
    maxCount: maxToSell,
  });
  customer.remaining -= sold.raw + sold.cooked;

  if (user === 'worker') {
    writeBackWorker(state, primary, stand);
  } else if (employee) {
    employee.carriedRaw = primary.raw;
    employee.carriedCooked = primary.cooked;
    state.market.stand.raw = stand.raw;
    state.market.stand.cooked = stand.cooked;
  } else {
    writeBackKitchen(state, primary, stand);
  }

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
    for (const milestoneId of proceeds.milestones) {
      events.push({
        type: 'loan-milestone',
        milestoneId,
        remaining: state.loan.remaining,
      });
    }
  }

  const marketPoint: Vec2 = {
    x: FARM_LAYOUT.market.x,
    z: FARM_LAYOUT.market.z + 0.7,
  };
  const sourcePoint: Vec2 =
    source ??
    (user === 'runner'
      ? { x: FARM_LAYOUT.kitchen.x + 2.15, z: FARM_LAYOUT.kitchen.z + 0.25 }
      : { x: state.worker.x, z: state.worker.z });
  emitSaleEvents({
    events,
    source: sourcePoint,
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

  return count > 0;
}
