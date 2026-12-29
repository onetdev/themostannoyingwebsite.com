import {
  clampInt,
  clampUnit,
  isRecord,
  readCoordinate,
  readNonNegative,
} from '@maw/utils/sanitize';
import { customersConfig, economyConfig, truckConfig } from '#/config';
import type { getDerivedStats } from '#/game/derived-stats';
import type {
  CustomerPhase,
  CustomerState,
  GameState,
  OrderLine,
  ProductId,
  QueueStandState,
} from '#/game/types';

const MAX_SAVED_CUSTOMERS = 64;

const CUSTOMER_PHASES: readonly CustomerPhase[] = [
  'walking',
  'waiting',
  'leaving',
];

function readCustomerPhase(value: unknown): CustomerPhase {
  return CUSTOMER_PHASES.includes(value as CustomerPhase)
    ? (value as CustomerPhase)
    : 'waiting';
}

function readLeaveReason(
  raw: unknown,
  served: boolean,
): CustomerState['leaveReason'] {
  if (raw === 'served' || raw === 'angry') {
    return raw;
  }
  return served ? 'served' : null;
}

const ORDER_PRODUCTS: readonly ProductId[] = [
  'rawEgg',
  'cookedEgg',
  'bread',
  'milk',
  'cheese',
  'butter',
];

function readProductId(raw: unknown): ProductId | null {
  if (typeof raw !== 'string') {
    return null;
  }
  return ORDER_PRODUCTS.includes(raw as ProductId) ? (raw as ProductId) : null;
}

function readOrder(raw: unknown, demand: number): OrderLine[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [{ product: 'rawEgg', count: demand, remaining: demand }];
  }
  const lines: OrderLine[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) {
      continue;
    }
    const product = readProductId(entry.product) ?? 'rawEgg';
    const count = clampInt(entry.count, 1, 999);
    const remaining = clampInt(entry.remaining, 0, count);
    lines.push({ product, count, remaining });
  }
  if (lines.length === 0) {
    return [{ product: 'rawEgg', count: demand, remaining: demand }];
  }
  return lines;
}

function readCustomer(
  raw: unknown,
  derived: ReturnType<typeof getDerivedStats>,
): CustomerState | null {
  if (
    !isRecord(raw) ||
    typeof raw.id !== 'number' ||
    !Number.isFinite(raw.id)
  ) {
    return null;
  }
  const demand = Math.max(1, clampInt(raw.demand, 1, 999));
  const phase = readCustomerPhase(raw.phase);
  const served = raw.served === true;
  const isPending = phase === 'walking' || (phase === 'waiting' && !served);
  const order = readOrder(raw.order, demand);
  const remaining = order.reduce((total, line) => total + line.remaining, 0);
  return {
    id: Math.max(1, clampInt(raw.id, 1, 999999)),
    colorIndex: clampInt(raw.colorIndex, 0, customersConfig.colorCount - 1),
    phase,
    x: readCoordinate(raw.x),
    z: readCoordinate(raw.z),
    facing: readCoordinate(raw.facing),
    demand,
    remaining: isPending ? remaining : 0,
    order: order.map((line) => ({
      ...line,
      remaining: isPending ? line.remaining : 0,
    })),
    anger: clampUnit(raw.anger),
    patience: Math.max(
      1,
      readNonNegative(raw.patience) || derived.customerPatience,
    ),
    isStar: raw.isStar === true,
    served,
    leaveReason: readLeaveReason(raw.leaveReason, served),
  };
}

export function readCustomers(
  raw: unknown,
  initial: GameState,
  derived: ReturnType<typeof getDerivedStats>,
): CustomerState[] {
  if (!Array.isArray(raw)) {
    return initial.market.customers;
  }
  const customers: CustomerState[] = [];
  raw.forEach((entry) => {
    if (customers.length >= MAX_SAVED_CUSTOMERS) {
      return;
    }
    const parsed = readCustomer(entry, derived);
    if (parsed) {
      customers.push(parsed);
    }
  });
  return customers;
}

export function readStand(raw: unknown, initial: GameState): QueueStandState {
  if (!isRecord(raw)) {
    return initial.market.stand;
  }
  return {
    raw: readNonNegative(raw.raw),
    cooked: readNonNegative(raw.cooked),
    rawRotten: readNonNegative(raw.rawRotten),
    cookedRotten: readNonNegative(raw.cookedRotten),
    rawRotTimer: Math.min(
      readNonNegative(raw.rawRotTimer),
      economyConfig.rot.eggSeconds,
    ),
    cookedRotTimer: Math.min(
      readNonNegative(raw.cookedRotTimer),
      economyConfig.rot.eggSeconds,
    ),
    bread: readNonNegative(raw.bread),
    milk: readNonNegative(raw.milk),
    cheese: readNonNegative(raw.cheese),
    butter: readNonNegative(raw.butter),
    breadRotten: readNonNegative(raw.breadRotten),
    milkRotten: readNonNegative(raw.milkRotten),
    cheeseRotten: readNonNegative(raw.cheeseRotten),
    butterRotten: readNonNegative(raw.butterRotten),
    breadRotTimer: Math.min(
      readNonNegative(raw.breadRotTimer),
      economyConfig.rot.eggSeconds,
    ),
    milkRotTimer: Math.min(
      readNonNegative(raw.milkRotTimer),
      economyConfig.rot.eggSeconds,
    ),
    cheeseRotTimer: Math.min(
      readNonNegative(raw.cheeseRotTimer),
      economyConfig.rot.eggSeconds,
    ),
    butterRotTimer: Math.min(
      readNonNegative(raw.butterRotTimer),
      economyConfig.rot.eggSeconds,
    ),
  };
}

export function clampStand(
  stand: QueueStandState,
  capacity: number,
): QueueStandState {
  const clamped = { ...stand };
  let remaining = capacity;
  for (const key of [
    'raw',
    'cooked',
    'bread',
    'milk',
    'cheese',
    'butter',
  ] as const) {
    clamped[key] = Math.min(Math.floor(clamped[key]), remaining);
    remaining -= clamped[key];
  }
  let rottenRemaining = capacity;
  for (const key of [
    'rawRotten',
    'cookedRotten',
    'breadRotten',
    'milkRotten',
    'cheeseRotten',
    'butterRotten',
  ] as const) {
    clamped[key] = Math.min(Math.floor(clamped[key]), rottenRemaining);
    rottenRemaining -= clamped[key];
  }
  return clamped;
}

export function readTruckLoad(raw: unknown): {
  loadRaw: number;
  loadCooked: number;
} {
  // A save taken during `leaving` already banked the sale in `departTruck`;
  // restoring that bed load would pay the same eggs twice.
  if (!isRecord(raw) || raw.phase === 'leaving') {
    return { loadRaw: 0, loadCooked: 0 };
  }
  const loadRaw = readNonNegative(raw.loadRaw);
  const loadCooked = readNonNegative(raw.loadCooked);
  const cleanRaw = Math.floor(loadRaw);
  const cleanCooked = Math.floor(loadCooked);
  if (cleanRaw + cleanCooked > truckConfig.capacity) {
    return { loadRaw: 0, loadCooked: 0 };
  }
  return { loadRaw: cleanRaw, loadCooked: cleanCooked };
}
