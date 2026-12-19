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
import { nextRandom } from './rng';
import type {
  CustomerPhase,
  CustomerState,
  GameState,
  MarketState,
  Vec2,
} from './types';

export interface CreateCustomerOptions {
  id: number;
  colorIndex: number;
  isStar: boolean;
  derived: DerivedStats;
  phase: CustomerPhase;
  slotIndex: number;
}

export function createQueueCustomer({
  id,
  colorIndex,
  isStar,
  derived,
  phase,
  slotIndex,
}: CreateCustomerOptions): CustomerState {
  const slot = getQueueSlot(slotIndex);
  const waiting = phase === 'waiting';
  return {
    id,
    colorIndex,
    phase,
    x: waiting ? slot.x : CUSTOMER_SPAWN.x,
    z: waiting ? slot.z : CUSTOMER_SPAWN.z,
    facing: waiting ? QUEUE_FRONT_FACING : Math.PI,
    demand: derived.customerDemand,
    remaining: derived.customerDemand,
    anger: 0,
    patience: derived.customerPatience,
    isStar,
    served: false,
    leaveReason: null,
  };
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
  return front;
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

function updateQueuedCustomer(
  customer: CustomerState,
  slotIndex: number,
  dt: number,
): void {
  const slot = getQueueSlot(slotIndex);

  if (customer.phase === 'walking') {
    if (moveToward(customer, slot, dt)) {
      customer.phase = 'waiting';
      customer.facing = QUEUE_FRONT_FACING;
    }
    return;
  }

  const distance = Math.hypot(customer.x - slot.x, customer.z - slot.z);
  if (distance > CUSTOMER_ARRIVE_DISTANCE) {
    moveToward(customer, slot, dt);
  }
  customer.facing = QUEUE_FRONT_FACING;

  // Hidden anger meter: only customers standing in line lose patience.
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
