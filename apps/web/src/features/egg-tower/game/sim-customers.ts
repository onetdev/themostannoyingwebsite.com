import {
  CUSTOMER_ARRIVE_DISTANCE,
  CUSTOMER_COLOR_COUNT,
  CUSTOMER_EXIT,
  CUSTOMER_SPAWN,
  CUSTOMER_WALK_SPEED,
  type DerivedStats,
  distanceBetween,
  getQueueSlot,
  QUEUE_FRONT_FACING,
} from './config';
import { isNight } from './day-cycle';
import { createOrderLine, getOrderRemaining } from './goods';
import { nextRandom } from './rng';
import type {
  CustomerPhase,
  CustomerState,
  GameState,
  MarketState,
  OrderLine,
  ProductId,
  Vec2,
} from './types';

export interface CreateCustomerOptions {
  id: number;
  colorIndex: number;
  isStar: boolean;
  derived: DerivedStats;
  phase: CustomerPhase;
  slotIndex: number;
  /** Products the farm can currently sell; defaults to plain eggs. */
  unlockedProducts?: readonly ProductId[];
}

/**
 * Builds the order lines a customer wants from what the farm produces.
 * Egg demand is the primary line; unlocked specialty goods take one line each
 * as long as at least one egg stays in the order, so the total always equals
 * `demand`.
 */
export function buildCustomerOrder(
  demand: number,
  unlockedProducts: readonly ProductId[] = ['rawEgg', 'cookedEgg'],
): OrderLine[] {
  const safeDemand = Math.max(1, Math.floor(demand));
  const products = unlockedProducts.filter(
    (product) =>
      product === 'rawEgg' ||
      product === 'cookedEgg' ||
      product === 'cornbread' ||
      product === 'cheese' ||
      product === 'butter',
  );
  if (products.length === 0) {
    return [createOrderLine('rawEgg', safeDemand)];
  }
  const hasCooked = products.includes('cookedEgg');
  const hasRaw = products.includes('rawEgg');
  const mainEgg: ProductId = hasCooked
    ? 'cookedEgg'
    : hasRaw
      ? 'rawEgg'
      : 'rawEgg';
  const specialties = products.filter(
    (product) => product !== 'rawEgg' && product !== 'cookedEgg',
  );
  // Reserve at least one egg for the primary line, then fill specialty lines
  // up to the demand budget (the remainder becomes the egg count).
  const maxSpecialties = Math.max(0, safeDemand - 1);
  const chosen = specialties.slice(0, maxSpecialties);
  const eggCount = Math.max(1, safeDemand - chosen.length);
  const lines: OrderLine[] = [createOrderLine(mainEgg, eggCount)];
  for (const product of chosen) {
    lines.push(createOrderLine(product, 1));
  }
  return lines;
}

export function createQueueCustomer({
  id,
  colorIndex,
  isStar,
  derived,
  phase,
  slotIndex,
  unlockedProducts,
}: CreateCustomerOptions): CustomerState {
  const slot = getQueueSlot(slotIndex);
  const waiting = phase === 'waiting';
  const demand = derived.customerDemand + derived.marketingOrderBonus;
  const order = buildCustomerOrder(demand, unlockedProducts);
  return {
    id,
    colorIndex,
    phase,
    x: waiting ? slot.x : CUSTOMER_SPAWN.x,
    z: waiting ? slot.z : CUSTOMER_SPAWN.z,
    facing: waiting ? QUEUE_FRONT_FACING : Math.PI,
    demand,
    remaining: getOrderRemaining(order),
    order,
    anger: 0,
    patience: derived.customerPatience,
    isStar,
    served: false,
    leaveReason: null,
  };
}

function orderProductsForState(state: GameState): ProductId[] {
  // Without the barn only raw eggs exist; once it is built cooked eggs are
  // the preferred egg line. Keep raw eggs as a fallback for stocked sales.
  const products: ProductId[] = state.buildings.barnBuilt
    ? ['cookedEgg', 'rawEgg']
    : ['rawEgg'];
  if (state.buildings.bakery && state.buildings.barnBuilt) {
    products.push('cornbread');
  }
  if (state.buildings.dairy.built && state.buildings.barnBuilt) {
    products.push('cheese', 'butter');
  }
  return products;
}

function isQueued(customer: CustomerState): boolean {
  return customer.phase === 'walking' || customer.phase === 'waiting';
}

/** Customers still in line, ordered first-come-first-served. */
export function getQueueCustomers(
  customers: readonly CustomerState[],
): CustomerState[] {
  return customers
    .filter(isQueued)
    .slice()
    .sort((a, b) => a.id - b.id);
}

/** The customer at the counter who can be served right now, if any. */
export function getFrontCustomer(
  market: Pick<MarketState, 'customers'>,
): CustomerState | null {
  const front = getQueueCustomers(market.customers)[0];
  if (front?.phase !== 'waiting') {
    return null;
  }
  // Only a customer physically standing at the front slot is serveable; the
  // next customer must walk up to slot 0 after the previous one leaves.
  const slot = getQueueSlot(0);
  if (distanceBetween(front, slot) > CUSTOMER_ARRIVE_DISTANCE) {
    return null;
  }
  return front;
}

/** True when the customer still has at least one unfulfilled order line. */
export function customerHasPendingOrder(customer: CustomerState): boolean {
  return (
    customer.remaining > 0 && customer.order.some((line) => line.remaining > 0)
  );
}

function randomValue(state: GameState): number {
  const result = nextRandom(state.rngState);
  state.rngState = result.seed;
  return result.value;
}

function randomBetween(state: GameState, min: number, max: number): number {
  return min + (max - min) * randomValue(state);
}

function scheduleNextCustomer(state: GameState, derived: DerivedStats): void {
  state.market.nextCustomerTimer = randomBetween(
    state,
    derived.customerSpawnMin,
    derived.customerSpawnMax,
  );
}

function spawnCustomer(state: GameState, derived: DerivedStats): void {
  const market = state.market;
  const isStar = randomValue(state) < derived.starChance;
  const colorIndex =
    Math.floor(randomValue(state) * CUSTOMER_COLOR_COUNT) %
    CUSTOMER_COLOR_COUNT;
  market.customers.push(
    createQueueCustomer({
      id: market.nextCustomerId,
      colorIndex,
      isStar,
      derived,
      phase: 'walking',
      slotIndex: 0,
      unlockedProducts: orderProductsForState(state),
    }),
  );
  market.nextCustomerId += 1;
  scheduleNextCustomer(state, derived);
}

function updateCustomerSpawns(
  state: GameState,
  dt: number,
  derived: DerivedStats,
): void {
  const market = state.market;
  // No new customers head out at night; anyone already queued stays put.
  if (isNight(state.elapsed)) {
    market.nextCustomerTimer = Math.min(market.nextCustomerTimer, 0.5);
    return;
  }
  const queuedCount = market.customers.filter(isQueued).length;
  if (queuedCount >= derived.queueCapacity) {
    market.nextCustomerTimer = 0;
    return;
  }

  market.nextCustomerTimer -= dt;
  if (market.nextCustomerTimer <= 0) {
    spawnCustomer(state, derived);
  }
}

function moveToward(
  customer: CustomerState,
  target: Vec2,
  dt: number,
): boolean {
  const deltaX = target.x - customer.x;
  const deltaZ = target.z - customer.z;
  const distance = Math.hypot(deltaX, deltaZ);
  const step = CUSTOMER_WALK_SPEED * dt;

  if (distance <= step || distance < 0.0001) {
    customer.x = target.x;
    customer.z = target.z;
    return true;
  }

  customer.x += (deltaX / distance) * step;
  customer.z += (deltaZ / distance) * step;
  customer.facing = Math.atan2(deltaX, deltaZ);
  return false;
}

function advanceQueueSlot(
  customer: CustomerState,
  slotIndex: number,
  dt: number,
): void {
  const slot = getQueueSlot(slotIndex);
  const distance = Math.hypot(customer.x - slot.x, customer.z - slot.z);
  if (distance > CUSTOMER_ARRIVE_DISTANCE) {
    const arrived = moveToward(customer, slot, dt);
    if (!arrived) {
      customer.phase = 'walking';
      customer.facing = Math.atan2(slot.x - customer.x, slot.z - customer.z);
      return;
    }
  }
  customer.x = slot.x;
  customer.z = slot.z;
  customer.phase = 'waiting';
  customer.facing = QUEUE_FRONT_FACING;
}

function updateQueuedCustomer(
  customer: CustomerState,
  slotIndex: number,
  dt: number,
): void {
  const slot = getQueueSlot(slotIndex);
  const isFront = slotIndex === 0;
  const distance = Math.hypot(customer.x - slot.x, customer.z - slot.z);
  // The next customer steps forward to slot 0 only when the slot is free.
  if (isFront && distance > CUSTOMER_ARRIVE_DISTANCE) {
    customer.phase = 'walking';
  } else if (!isFront && customer.phase === 'walking') {
    // A new arrival still heading to their slot.
    advanceQueueSlot(customer, slotIndex, dt);
    return;
  } else if (!isFront && distance > CUSTOMER_ARRIVE_DISTANCE) {
    // A waiting customer from a shifted queue (e.g. save) walks to their slot.
    if (customer.phase === 'waiting') {
      customer.phase = 'walking';
    }
    advanceQueueSlot(customer, slotIndex, dt);
    return;
  }

  if (customer.phase === 'walking') {
    advanceQueueSlot(customer, slotIndex, dt);
    if ((customer.phase as CustomerPhase) !== 'waiting') {
      return;
    }
  }

  // Reached the slot: waiting customers at the counter lose patience only.
  customer.x = slot.x;
  customer.z = slot.z;
  customer.facing = QUEUE_FRONT_FACING;
  customer.anger = Math.min(
    1,
    customer.anger + dt / Math.max(customer.patience, 0.1),
  );
  if (customer.anger >= 1) {
    customer.phase = 'leaving';
    customer.remaining = 0;
    customer.served = false;
    customer.leaveReason = 'angry';
  }
}

function updateQueue(state: GameState, dt: number): void {
  const queued = getQueueCustomers(state.market.customers);
  // Process from front to back so a just-served customer freeing slot 0 lets
  // the next customer start walking this tick (never instant service).
  queued.forEach((customer, index) => {
    updateQueuedCustomer(customer, index, dt);
  });
}

function updateLeavingCustomers(state: GameState, dt: number): void {
  const leaving = state.market.customers.filter(
    (customer) => customer.phase === 'leaving',
  );
  for (const customer of leaving) {
    moveToward(customer, CUSTOMER_EXIT, dt);
  }

  state.market.customers = state.market.customers.filter((customer) => {
    if (customer.phase !== 'leaving') {
      return true;
    }
    return distanceBetween(customer, CUSTOMER_EXIT) > CUSTOMER_ARRIVE_DISTANCE;
  });
}

export function updateCustomers(
  state: GameState,
  dt: number,
  derived: DerivedStats,
): void {
  updateCustomerSpawns(state, dt, derived);
  updateQueue(state, dt);
  updateLeavingCustomers(state, dt);
}
