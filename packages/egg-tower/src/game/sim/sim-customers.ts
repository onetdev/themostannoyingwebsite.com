import { customersConfig } from '#/config';
import { isNight } from '#/game/clock';
import { type DerivedStats, distanceBetween } from '#/game/derived-stats';
import { createOrderLine, getOrderRemaining } from '#/game/economy/goods';
import {
  CUSTOMER_SPAWN,
  getCustomerTravelPoints,
  getQueueSlot,
  QUEUE_FRONT_FACING,
} from '#/game/layout/positions';
import { FARM_TILE_BOUNDS, GATE_TILE_RECT } from '#/game/layout/tile-map';
import { nextRandomBetween, nextRandomValue } from '#/game/rng';
import type {
  CustomerPhase,
  CustomerState,
  GameState,
  MarketState,
  OrderLine,
  ProductId,
  Vec2,
} from '#/game/types';
import { moveToward } from './motion';
import { transitionCustomerPhase } from './state-machine/customer-phase';

export interface CreateCustomerOptions {
  id: number;
  colorIndex: number;
  isStar: boolean;
  derived: DerivedStats;
  phase: CustomerPhase;
  slotIndex: number;
  /** Products the farm can currently sell; defaults to plain eggs. */
  unlockedProducts?: readonly ProductId[];
  /** Active 1-day marketing campaign boosts order size. */
  marketingActive?: boolean;
  /** Entry point for a walking customer; defaults to the default-seed edge. */
  spawn?: Vec2;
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
      product === 'bread' ||
      product === 'milk' ||
      product === 'cheese' ||
      product === 'butter',
  );
  if (products.length === 0) {
    return [createOrderLine('rawEgg', safeDemand)];
  }
  const hasCooked = products.includes('cookedEgg');
  const mainEgg: ProductId = hasCooked ? 'cookedEgg' : 'rawEgg';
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
  marketingActive = false,
  spawn,
}: CreateCustomerOptions): CustomerState {
  const slot = getQueueSlot(slotIndex);
  const waiting = phase === 'waiting';
  const demand =
    derived.customerDemand +
    (marketingActive ? derived.marketingOrderBonus : 0);
  const order = buildCustomerOrder(demand, unlockedProducts);
  const entry = spawn ?? CUSTOMER_SPAWN;
  return {
    id,
    colorIndex,
    phase,
    x: waiting ? slot.x : entry.x,
    z: waiting ? slot.z : entry.z,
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

/**
 * Products customers can order from the farm's existing buildings: raw eggs
 * always, cooked eggs once the barn exists, bread with the bakery and
 * milk/cheese/butter with the dairy pasture.
 */
export function orderProductsForState(state: GameState): ProductId[] {
  // Without the barn only raw eggs exist; once it is built cooked eggs are
  // the preferred egg line. Keep raw eggs as a fallback for stocked sales.
  const products: ProductId[] = state.buildings.barnBuilt
    ? ['cookedEgg', 'rawEgg']
    : ['rawEgg'];
  if (state.buildings.bakery && state.buildings.barnBuilt) {
    products.push('bread');
  }
  if (state.buildings.dairy.built && state.buildings.barnBuilt) {
    products.push('milk', 'cheese', 'butter');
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
  if (distanceBetween(front, slot) > customersConfig.arriveDistance) {
    return null;
  }
  return front;
}

function scheduleNextCustomer(state: GameState, derived: DerivedStats): void {
  state.market.nextCustomerTimer = nextRandomBetween(
    state,
    derived.customerSpawnMin,
    derived.customerSpawnMax,
  );
}

function hasActiveMarketing(state: GameState): boolean {
  return state.marketingRemaining > 0;
}

function spawnCustomer(state: GameState, derived: DerivedStats): void {
  const market = state.market;
  const marketingActive = hasActiveMarketing(state);
  const starChance =
    derived.starChance +
    (marketingActive ? derived.marketingStarChanceBonus : 0);
  const isStar = nextRandomValue(state) < starChance;
  const colorIndex =
    Math.floor(nextRandomValue(state) * customersConfig.colorCount) %
    customersConfig.colorCount;
  market.customers.push(
    createQueueCustomer({
      id: market.nextCustomerId,
      colorIndex,
      isStar,
      derived,
      phase: 'walking',
      slotIndex: 0,
      unlockedProducts: orderProductsForState(state),
      marketingActive,
      spawn: getCustomerTravelPoints(state.islandSeed).spawn,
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
  if (isNight(state.timeOfDay, state.cheats.timeOverride)) {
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

function advanceQueueSlot(
  customer: CustomerState,
  slotIndex: number,
  dt: number,
): void {
  const slot = getQueueSlot(slotIndex);
  const distance = Math.hypot(customer.x - slot.x, customer.z - slot.z);
  if (distance > customersConfig.arriveDistance) {
    const arrived = moveToward(customer, slot, customersConfig.walkSpeed * dt);
    if (!arrived) {
      customer.phase = transitionCustomerPhase(customer.phase, 'WALK_TO_SLOT');
      customer.facing = Math.atan2(slot.x - customer.x, slot.z - customer.z);
      return;
    }
  }
  customer.x = slot.x;
  customer.z = slot.z;
  customer.phase = transitionCustomerPhase(customer.phase, 'REACHED_SLOT');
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
  if (isFront && distance > customersConfig.arriveDistance) {
    customer.phase = transitionCustomerPhase(customer.phase, 'WALK_TO_SLOT');
  } else if (!isFront && customer.phase === 'walking') {
    // A new arrival still heading to their slot.
    advanceQueueSlot(customer, slotIndex, dt);
    return;
  } else if (!isFront && distance > customersConfig.arriveDistance) {
    // A waiting customer from a shifted queue (e.g. save) walks to their slot.
    if (customer.phase === 'waiting') {
      customer.phase = transitionCustomerPhase(customer.phase, 'WALK_TO_SLOT');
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
    customer.phase = transitionCustomerPhase(customer.phase, 'GAVE_UP');
    customer.remaining = 0;
    customer.order.forEach((line) => {
      line.remaining = 0;
    });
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

/**
 * The crosswalk strip on the pavement row where the truck gate sits. Leaving
 * customers pass through it; while the truck is maneuvering (arriving or
 * leaving through the gate) they wait on the pavement just before the strip.
 */
const CROSSWALK_START_X = GATE_TILE_RECT.tx;
const CROSSWALK_Z = FARM_TILE_BOUNDS.maxTZ + 0.5;
const CROSSWALK_WAIT_MARGIN = 0.55;

function isTruckManeuvering(state: GameState): boolean {
  return state.truck.phase === 'arriving' || state.truck.phase === 'leaving';
}

/**
 * True when a leaving customer is about to step onto the crosswalk strip while
 * the truck is maneuvering through the gate: hold them just short of it.
 * Customers already on the strip keep walking east off it (never snap back).
 */
function shouldWaitAtCrosswalk(
  state: GameState,
  customer: CustomerState,
): boolean {
  if (!isTruckManeuvering(state)) {
    return false;
  }
  if (Math.abs(customer.z - CROSSWALK_Z) > 0.6) {
    return false;
  }
  const waitX = CROSSWALK_START_X - CROSSWALK_WAIT_MARGIN;
  return customer.x >= waitX && customer.x < CROSSWALK_START_X;
}

function updateLeavingCustomers(state: GameState, dt: number): void {
  const leaving = state.market.customers.filter(
    (customer) => customer.phase === 'leaving',
  );
  const exit = getCustomerTravelPoints(state.islandSeed).exit;
  const step = customersConfig.walkSpeed * dt;
  for (const customer of leaving) {
    // Customers heading right along the pavement pass through the crosswalk;
    // while the truck is maneuvering they wait just before stepping onto it.
    if (shouldWaitAtCrosswalk(state, customer)) {
      customer.x = CROSSWALK_START_X - CROSSWALK_WAIT_MARGIN;
      continue;
    }
    moveToward(customer, exit, step);
  }

  state.market.customers = state.market.customers.filter((customer) => {
    if (customer.phase !== 'leaving') {
      return true;
    }
    return distanceBetween(customer, exit) > customersConfig.arriveDistance;
  });
}

/**
 * The marketing campaign timer is ticked at the start of customer updates so
 * spawns during this tick see the buff only while `marketingRemaining > 0`.
 */
export function updateMarketing(state: GameState, dt: number): void {
  state.marketingRemaining = Math.max(0, state.marketingRemaining - dt);
}

/**
 * Dismisses the waiting customer queue (e.g. when the player sleeps through
 * the night): clears customers still in line without a sale. Customers who
 * already left (served or angry) walk on unaffected. Returns how many were
 * dismissed.
 */
export function dismissCustomerQueue(state: GameState): number {
  const remaining: CustomerState[] = [];
  let dismissed = 0;
  for (const customer of state.market.customers) {
    if (isQueued(customer)) {
      dismissed += 1;
      continue;
    }
    remaining.push(customer);
  }
  state.market.customers = remaining;
  return dismissed;
}

export function updateCustomers(
  state: GameState,
  dt: number,
  derived: DerivedStats,
): void {
  updateMarketing(state, dt);
  updateCustomerSpawns(state, dt, derived);
  updateQueue(state, dt);
  updateLeavingCustomers(state, dt);
}
