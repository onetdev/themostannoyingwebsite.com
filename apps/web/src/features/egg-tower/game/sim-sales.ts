import {
  FARM_LAYOUT,
  getDerivedStats,
  QUEUE_STAND,
  STAR_BONUS_MULTIPLIER,
} from './config';
import { applySaleProceeds, roundCurrency } from './economy';
import {
  addStandProduct,
  getOrderRemaining,
  getStandProduct,
  takeStandProduct,
} from './goods';
import { getFrontCustomer } from './sim-customers';
import type {
  CustomerState,
  GameState,
  OrderLine,
  ProductId,
  SimulationEvent,
  Vec2,
} from './types';

interface Stock {
  raw: number;
  cooked: number;
}

interface OrderProduct {
  product: ProductId;
  count: number;
}

function finishCustomer(state: GameState, customer: CustomerState): void {
  customer.phase = 'leaving';
  customer.remaining = 0;
  customer.order.forEach((line) => {
    line.remaining = 0;
  });
  customer.served = true;
  customer.leaveReason = 'served';
  state.stats.customersServed += 1;
}

function productPrice(state: GameState, product: ProductId): number {
  const derived = getDerivedStats(state.upgrades);
  switch (product) {
    case 'rawEgg':
      return derived.rawPrice;
    case 'cookedEgg':
      return derived.cookedPrice;
    case 'cornbread':
      return derived.cornbreadPrice;
    case 'cheese':
      return derived.cheesePrice;
    case 'butter':
      return derived.butterPrice;
    default:
      return 0;
  }
}

function sourceStockFor(
  state: GameState,
  user: SellCustomerRequest['user'],
): { stock: Stock; stand: boolean } {
  if (user === 'stand') {
    return {
      stock: {
        raw: state.market.stand.raw,
        cooked: state.market.stand.cooked,
      },
      stand: true,
    };
  }
  return {
    stock: {
      raw: state.worker.carriedRaw,
      cooked: state.worker.carriedCooked,
    },
    stand: false,
  };
}

function writeBackStock(
  state: GameState,
  user: SellCustomerRequest['user'],
  stock: Stock,
): void {
  if (user === 'stand') {
    state.market.stand.raw = stock.raw;
    state.market.stand.cooked = stock.cooked;
    return;
  }
  state.worker.carriedRaw = stock.raw;
  state.worker.carriedCooked = stock.cooked;
}

interface TakeResult {
  sold: OrderProduct[];
  count: number;
}

/**
 * Eggs are interchangeable: a raw/cooked egg order line can be filled with
 * cooked eggs first, then raw eggs from the same stock.
 */
function takeEggProduct(
  cooked: number,
  raw: number,
  wanted: number,
  maxCount: number,
): { cooked: number; raw: number; count: number } {
  const cookedTake = Math.min(cooked, wanted, maxCount);
  const rawTake = Math.min(raw, wanted - cookedTake, maxCount - cookedTake);
  return { cooked: cookedTake, raw: rawTake, count: cookedTake + rawTake };
}

function takeFromStand(
  stand: GameState['market']['stand'],
  order: readonly OrderLine[],
  maxCount: number,
): TakeResult {
  const sold: OrderProduct[] = [];
  let count = 0;
  for (const line of order) {
    if (count >= maxCount || line.remaining <= 0) {
      continue;
    }
    const wanted = line.remaining;
    if (line.product === 'rawEgg' || line.product === 'cookedEgg') {
      const taken = takeEggProduct(
        stand.cooked,
        stand.raw,
        wanted,
        maxCount - count,
      );
      if (taken.cooked > 0) {
        takeStandProduct(stand, 'cookedEgg', taken.cooked);
        sold.push({ product: 'cookedEgg', count: taken.cooked });
      }
      if (taken.raw > 0) {
        takeStandProduct(stand, 'rawEgg', taken.raw);
        sold.push({ product: 'rawEgg', count: taken.raw });
      }
      count += taken.count;
      continue;
    }
    const available = getStandProduct(stand, line.product);
    const take = Math.min(available, wanted, maxCount - count);
    if (take > 0) {
      takeStandProduct(stand, line.product, take);
      sold.push({ product: line.product, count: take });
      count += take;
    }
  }
  return { sold, count };
}

function takeFromWorkerAndStand(
  state: GameState,
  order: readonly OrderLine[],
  maxCount: number,
): TakeResult {
  const sold: OrderProduct[] = [];
  let count = 0;
  for (const line of order) {
    if (count >= maxCount || line.remaining <= 0) {
      continue;
    }
    const wanted = line.remaining;
    if (line.product === 'rawEgg' || line.product === 'cookedEgg') {
      // Worker carries sale first; fall back to stand eggs.
      const fromWorker = takeEggProduct(
        state.worker.carriedCooked,
        state.worker.carriedRaw,
        wanted,
        maxCount - count,
      );
      if (fromWorker.cooked > 0) {
        state.worker.carriedCooked -= fromWorker.cooked;
        sold.push({ product: 'cookedEgg', count: fromWorker.cooked });
      }
      if (fromWorker.raw > 0) {
        state.worker.carriedRaw -= fromWorker.raw;
        sold.push({ product: 'rawEgg', count: fromWorker.raw });
      }
      count += fromWorker.count;
      if (fromWorker.count < Math.min(wanted, maxCount - count)) {
        const fromStand = takeEggProduct(
          state.market.stand.cooked,
          state.market.stand.raw,
          wanted - fromWorker.count,
          maxCount - count,
        );
        if (fromStand.cooked > 0) {
          takeStandProduct(state.market.stand, 'cookedEgg', fromStand.cooked);
          sold.push({ product: 'cookedEgg', count: fromStand.cooked });
        }
        if (fromStand.raw > 0) {
          takeStandProduct(state.market.stand, 'rawEgg', fromStand.raw);
          sold.push({ product: 'rawEgg', count: fromStand.raw });
        }
        count += fromStand.count;
      }
      continue;
    }
    // Specialty goods come from the stand even when the worker is at the counter.
    const available = getStandProduct(state.market.stand, line.product);
    const take = Math.min(available, wanted, maxCount - count);
    if (take > 0) {
      takeStandProduct(state.market.stand, line.product, take);
      sold.push({ product: line.product, count: take });
      count += take;
    }
  }
  return { sold, count };
}

interface SalePointContext {
  state: GameState;
  user: SellCustomerRequest['user'];
  sold: OrderProduct[];
  events: SimulationEvent[];
  source: Vec2 | undefined;
}

function emitSaleEvents(context: SalePointContext): void {
  const { state, user, sold, events, source } = context;
  const salePoint: Vec2 = {
    x: FARM_LAYOUT.market.x,
    z: FARM_LAYOUT.market.z + 0.7,
  };
  for (const entry of sold) {
    const from =
      source ??
      (user === 'stand'
        ? QUEUE_STAND
        : entry.product === 'rawEgg' || entry.product === 'cookedEgg'
          ? { x: state.worker.x, z: state.worker.z }
          : { x: FARM_LAYOUT.market.x, z: FARM_LAYOUT.market.z });
    events.push({
      type: 'egg-transfer',
      from,
      to: salePoint,
      toTarget: 'market',
      count: entry.count,
      cooked: entry.product !== 'rawEgg' && entry.product !== 'corn',
      product: entry.product,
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
  if (!customer?.order.length) {
    return false;
  }
  const staffing = sourceStockFor(state, user);
  // Snapshot for events/flights, then apply the sale from the right stock.
  const result =
    user === 'stand'
      ? takeFromStand(state.market.stand, customer.order, maxToSell)
      : takeFromWorkerAndStand(state, customer.order, maxToSell);

  if (result.count <= 0) {
    void staffing;
    return false;
  }

  // Distribute sold units across order lines in order (eggs satisfy egg lines).
  const soldCounts = new Map<ProductId, number>();
  for (const entry of result.sold) {
    soldCounts.set(
      entry.product,
      (soldCounts.get(entry.product) ?? 0) + entry.count,
    );
  }
  const consumedEggs =
    (soldCounts.get('rawEgg') ?? 0) + (soldCounts.get('cookedEgg') ?? 0);
  let eggPool = consumedEggs;
  customer.order.forEach((line) => {
    if (line.remaining <= 0) {
      return;
    }
    if (line.product === 'rawEgg' || line.product === 'cookedEgg') {
      const taken = Math.min(line.remaining, eggPool);
      line.remaining -= taken;
      eggPool -= taken;
      return;
    }
    const taken = Math.min(line.remaining, soldCounts.get(line.product) ?? 0);
    if (taken > 0) {
      soldCounts.set(line.product, (soldCounts.get(line.product) ?? 0) - taken);
      line.remaining -= taken;
    }
  });
  customer.remaining = getOrderRemaining(customer.order);

  const multiplier = customer.isStar ? STAR_BONUS_MULTIPLIER : 1;
  const gross = roundCurrency(
    result.sold.reduce(
      (total, entry) =>
        total + productPrice(state, entry.product) * entry.count,
      0,
    ) * multiplier,
  );
  state.stats.eggsSold += result.sold
    .filter(
      (entry) => entry.product === 'rawEgg' || entry.product === 'cookedEgg',
    )
    .reduce((total, entry) => total + entry.count, 0);
  const proceeds = applySaleProceeds(state, gross);
  events.push({
    type: 'sale',
    gross: proceeds.gross,
    wallet: proceeds.wallet,
    garnish: proceeds.garnish,
    x: customer.x,
    z: customer.z,
    isStar: customer.isStar,
  });
  for (const milestone of proceeds.milestones) {
    events.push({
      type: 'loan-milestone',
      offerId: milestone.offerId,
      milestoneId: milestone.milestoneId,
      remaining: proceeds.remaining,
    });
  }
  // Keep hired employees' carried eggs balanced after a worker sale.
  if (user === 'worker') {
    writeBackStock(state, user, {
      raw: state.worker.carriedRaw,
      cooked: state.worker.carriedCooked,
    });
  }
  emitSaleEvents({
    state,
    user,
    sold: result.sold,
    events,
    source,
  });

  if (customer.remaining <= 0) {
    finishCustomer(state, customer);
  }
  return result.count > 0;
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
  return sellToCustomer({
    state,
    user: 'stand',
    maxToSell: customer.remaining,
    events,
    source: QUEUE_STAND,
  });
}

export function addStandStock(
  stand: GameState['market']['stand'],
  product: ProductId,
  count: number,
): void {
  addStandProduct(stand, product, count);
}
