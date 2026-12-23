import {
  AUTOMATION_ORDER,
  type AutomationId,
  BREAD_CAPACITY,
  COOP_UPGRADE_MAX_LEVEL,
  CUSTOMER_COLOR_COUNT,
  createDefaultAutomation,
  createDefaultUpgrades,
  DAIRY_MAX_LEVEL,
  DAIRY_PRODUCT_CAPACITY,
  DATA_CENTER_MAX_LEVEL,
  EGG_ROT_SECONDS,
  EGG_TOWER_SAVE_VERSION,
  FARM_LAYOUT,
  FLOUR_CAPACITY,
  getCoopEggCapacity,
  getDairyCapacity,
  getDerivedStats,
  getEmployeeCarryCapacity,
  getHenCapacity,
  getQueueSlot,
  getSiloCapacity,
  getWheatClumpPositions,
  LOAN_OFFER_ORDER,
  LOAN_OFFERS,
  MAX_COWS,
  PICKUP_TRUCK_CAPACITY,
  SILO_MAX_LEVEL,
  UPGRADE_DEFINITIONS,
  type UpgradeId,
} from './config';
import { roundCurrency } from './economy';
import { INITIAL_RNG_SEED } from './rng';
import { createInitialState } from './sim/simulation';
import {
  createStatHistory,
  decodeStatHistory,
  normalizeStatHistoryTotals,
  STAT_HISTORY_MAX_STEPS,
  STAT_HISTORY_SAMPLE_SECONDS,
  type StatHistoryTotals,
  type StatSnapshot,
} from './stats-history';
import type {
  AccountingState,
  AutomationState,
  BuildingsState,
  CoopState,
  CustomerPhase,
  CustomerState,
  EmployeeState,
  ExplosionState,
  GameState,
  KitchenState,
  LoanOfferId,
  LoanState,
  OrderLine,
  ProductId,
  QueueStandState,
  UpgradeLevels,
  WheatClumpState,
} from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampInt(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return min;
  }
  return Math.min(Math.max(Math.round(value), min), max);
}

function clampUnit(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.min(Math.max(value, 0), 1);
}

function readNonNegative(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(value, 0);
}

function readFinite(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return value;
}

function readUpgrades(raw: unknown): UpgradeLevels {
  const upgrades: UpgradeLevels = createDefaultUpgrades();
  if (!isRecord(raw)) {
    return upgrades;
  }
  for (const id of Object.keys(upgrades) as UpgradeId[]) {
    upgrades[id] = clampInt(raw[id], 1, UPGRADE_DEFINITIONS[id].maxLevel);
  }
  return upgrades;
}

function readAutomation(raw: unknown): AutomationState {
  if (!isRecord(raw)) {
    return createDefaultAutomation();
  }
  const automation = createDefaultAutomation();
  for (const id of AUTOMATION_ORDER) {
    automation[id] = raw[id] === true;
  }
  return automation;
}

function isLoanOfferId(value: unknown): value is LoanOfferId {
  return LOAN_OFFER_ORDER.includes(value as LoanOfferId);
}

function readLoanEntry(raw: unknown): LoanState | null {
  if (!isRecord(raw) || !isLoanOfferId(raw.id)) {
    return null;
  }
  const offer = LOAN_OFFERS[raw.id];
  const remaining = Math.min(
    offer.principal,
    roundCurrency(readNonNegative(raw.remaining)),
  );
  const paid = Math.min(
    offer.principal,
    roundCurrency(readNonNegative(raw.paid)),
  );
  return {
    id: raw.id,
    remaining,
    paid: Math.min(paid, roundCurrency(offer.principal - remaining)),
    milestonesReached: clampInt(
      raw.milestonesReached,
      0,
      offer.milestones.length,
    ),
  };
}

function readLoans(rawLoans: unknown, rawLegacyLoan: unknown): LoanState[] {
  if (Array.isArray(rawLoans)) {
    const seen = new Set<LoanOfferId>();
    const loans: LoanState[] = [];
    for (const entry of rawLoans) {
      const loan = readLoanEntry(entry);
      if (!loan || seen.has(loan.id)) {
        continue;
      }
      seen.add(loan.id);
      loans.push(loan);
      if (loans.length >= LOAN_OFFER_ORDER.length) {
        break;
      }
    }
    return loans;
  }
  // Version 2 saves used a single mandatory $3,000 barn loan; migrate it into
  // a taken Medium offer when the save actually has any loan activity.
  if (isRecord(rawLegacyLoan)) {
    const remaining = roundCurrency(readNonNegative(rawLegacyLoan.remaining));
    const paid = roundCurrency(readNonNegative(rawLegacyLoan.paid));
    const active = remaining > 0 || paid > 0;
    if (!active) {
      return [];
    }
    const offer = LOAN_OFFERS.medium;
    const loan: LoanState = {
      id: 'medium',
      remaining: Math.min(offer.principal, remaining),
      paid: Math.min(offer.principal, paid),
      milestonesReached: clampInt(rawLegacyLoan.milestonesReached, 0, 4),
    };
    loan.paid = Math.min(
      loan.paid,
      roundCurrency(offer.principal - loan.remaining),
    );
    return [loan];
  }
  return [];
}

function readExplosions(raw: unknown): ExplosionState[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const explosions: ExplosionState[] = [];
  raw.forEach((entry) => {
    if (!isRecord(entry) || typeof entry.id !== 'number') {
      return;
    }
    explosions.push({
      id: Math.max(1, clampInt(entry.id, 1, 999999)),
      x: readCoordinate(entry.x),
      z: readCoordinate(entry.z),
      startedAt: readNonNegative(entry.startedAt),
    });
  });
  return explosions.slice(-24);
}

function readAccounting(raw: unknown): AccountingState {
  if (!isRecord(raw)) {
    return {
      timer: 0,
      payrollUnpaid: false,
      negativeStreak: 0,
    };
  }
  return {
    timer: readNonNegative(raw.timer),
    payrollUnpaid: raw.payrollUnpaid === true,
    negativeStreak: clampInt(raw.negativeStreak, 0, 3),
  };
}

function readStats(
  raw: unknown,
  fallback: GameState['stats'],
): GameState['stats'] {
  if (!isRecord(raw)) {
    return fallback;
  }
  return {
    eggsLaid: readNonNegative(raw.eggsLaid),
    eggsCollected: readNonNegative(raw.eggsCollected),
    eggsCooked: readNonNegative(raw.eggsCooked),
    eggsSold: readNonNegative(raw.eggsSold),
    eggsShipped: readNonNegative(raw.eggsShipped),
    truckTrips: readNonNegative(raw.truckTrips),
    coinsEarned: readNonNegative(raw.coinsEarned),
    upgradesBought: readNonNegative(raw.upgradesBought),
    customersServed: readNonNegative(raw.customersServed),
    chickensLost: readNonNegative(raw.chickensLost),
    eggsRotten: readNonNegative(raw.eggsRotten),
    eggsTrashed: readNonNegative(raw.eggsTrashed),
    goodsRotten: readNonNegative(raw.goodsRotten),
    goodsTrashed: readNonNegative(raw.goodsTrashed),
    customersExploded: readNonNegative(raw.customersExploded),
    wheatHarvested: readNonNegative(raw.wheatHarvested ?? raw.cornHarvested),
    breadBaked: readNonNegative(raw.breadBaked ?? raw.cornbreadBaked),
    milkProduced: readNonNegative(raw.milkProduced),
    milkCollected: readNonNegative(raw.milkCollected),
    milkChurned: readNonNegative(raw.milkChurned),
    milkSold: readNonNegative(raw.milkSold),
    cheeseMade: readNonNegative(raw.cheeseMade),
    butterMade: readNonNegative(raw.butterMade),
  };
}

function readHistoryTotals(raw: unknown): StatHistoryTotals | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  return normalizeStatHistoryTotals(raw);
}

/**
 * Reads the packed one-hour stat history. A missing history in an older save
 * starts a fresh baseline from the saved counters instead of inventing a
 * misleading line back to zero. Any malformed or inconsistent history is
 * discarded the same way.
 */
function readStatsHistory(
  raw: unknown,
  stats: GameState['stats'],
  elapsed: number,
): StatSnapshot[] {
  const baseline = (): StatSnapshot[] => createStatHistory(stats, elapsed);
  if (!isRecord(raw)) {
    return baseline();
  }
  if (
    typeof raw.from !== 'number' ||
    !Number.isInteger(raw.from) ||
    raw.from < 0 ||
    raw.from % STAT_HISTORY_SAMPLE_SECONDS !== 0 ||
    !Array.isArray(raw.steps) ||
    raw.steps.length > STAT_HISTORY_MAX_STEPS
  ) {
    return baseline();
  }
  const base = readHistoryTotals(raw.base);
  if (!base) {
    return baseline();
  }
  const steps: StatHistoryTotals[] = [];
  for (const step of raw.steps) {
    const totals = readHistoryTotals(step);
    if (!totals) {
      return baseline();
    }
    steps.push(totals);
  }
  const history = decodeStatHistory({ from: raw.from, base, steps });
  const latest = history[history.length - 1];
  const expectedLatestAt =
    Math.floor(elapsed / STAT_HISTORY_SAMPLE_SECONDS) *
    STAT_HISTORY_SAMPLE_SECONDS;
  if (!latest || latest.at !== expectedLatestAt) {
    return baseline();
  }
  for (const sample of history) {
    if (
      sample.eggsLaid > stats.eggsLaid ||
      sample.eggsCollected > stats.eggsCollected ||
      sample.eggsCooked > stats.eggsCooked ||
      sample.eggsSold > stats.eggsSold ||
      sample.milkProduced > stats.milkProduced ||
      sample.milkCollected > stats.milkCollected ||
      sample.milkChurned > stats.milkChurned ||
      sample.milkSold > stats.milkSold
    ) {
      return baseline();
    }
  }
  return history;
}

function readCoops(raw: unknown, fallback: CoopState[]): CoopState[] {
  if (!Array.isArray(raw)) {
    return fallback;
  }
  const savedCoops = new Map<string, Record<string, unknown>>();
  for (const entry of raw) {
    if (isRecord(entry) && typeof entry.id === 'string') {
      savedCoops.set(entry.id, entry);
    }
  }

  return fallback.map((coop) => {
    const saved = savedCoops.get(coop.id);
    if (!saved) {
      return coop;
    }
    // Legacy saves stored a single per-coop speed level; treat it as quota.
    const quotaLevel = clampInt(
      saved.quotaLevel ?? saved.speedLevel,
      1,
      COOP_UPGRADE_MAX_LEVEL,
    );
    const storageLevel = clampInt(
      saved.storageLevel ?? saved.speedLevel,
      1,
      COOP_UPGRADE_MAX_LEVEL,
    );
    return {
      ...coop,
      unlocked: saved.unlocked === true,
      hens: clampInt(saved.hens, 0, getHenCapacity(quotaLevel)),
      eggs: Math.floor(
        Math.min(readNonNegative(saved.eggs), getCoopEggCapacity(storageLevel)),
      ),
      rotten: Math.floor(
        Math.min(
          readNonNegative(saved.rotten),
          getCoopEggCapacity(storageLevel),
        ),
      ),
      rotTimer: Math.min(readNonNegative(saved.rotTimer), EGG_ROT_SECONDS),
      layTimer: readNonNegative(saved.layTimer),
      bank: roundCurrency(readNonNegative(saved.bank)),
      quotaLevel,
      quotaBank: roundCurrency(
        readNonNegative(saved.quotaBank ?? saved.speedBank),
      ),
      storageLevel,
      storageBank: roundCurrency(readNonNegative(saved.storageBank)),
    };
  });
}

/**
 * Resolves whether a loaded farm keeps a chicken area.
 *
 * Legacy saves (v2–v4) always shipped a pre-built coop, so an old farm keeps
 * its flock regardless of the stored coop flags. A v5 save only has a chicken
 * area when the player bought one (`buildings.chickenArea`/unlocked coop).
 */
function resolveLegacyChickenArea(
  buildings: GameState['buildings'],
  coops: readonly CoopState[],
  version: unknown,
): boolean {
  const legacyPreBuiltCoop = typeof version === 'number' && version < 5;
  return (
    buildings.chickenArea ||
    coops.some((coop) => coop.unlocked) ||
    legacyPreBuiltCoop
  );
}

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

function readCoordinate(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

// Only products customers can actually order; legacy saves that name other
// goods fall back to rawEgg instead of producing an unservable line.
const ORDER_PRODUCTS: readonly ProductId[] = [
  'rawEgg',
  'cookedEgg',
  'bread',
  'milk',
  'cheese',
  'butter',
];

// v2/v3 saves predate the wheat/flour/bread rename; map legacy product ids to
// their v4 equivalents at the parse boundary.
const LEGACY_PRODUCT_ALIASES: Record<string, ProductId> = {
  corn: 'wheat',
  cornmeal: 'flour',
  cornbread: 'bread',
};

function readProductId(raw: unknown): ProductId | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const aliased = LEGACY_PRODUCT_ALIASES[raw] ?? raw;
  return ORDER_PRODUCTS.includes(aliased as ProductId)
    ? (aliased as ProductId)
    : null;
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
    colorIndex: clampInt(raw.colorIndex, 0, CUSTOMER_COLOR_COUNT - 1),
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

function readCustomers(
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

function readStand(raw: unknown, initial: GameState): QueueStandState {
  if (!isRecord(raw)) {
    return initial.market.stand;
  }
  return {
    raw: readNonNegative(raw.raw),
    cooked: readNonNegative(raw.cooked),
    rawRotten: readNonNegative(raw.rawRotten),
    cookedRotten: readNonNegative(raw.cookedRotten),
    rawRotTimer: Math.min(readNonNegative(raw.rawRotTimer), EGG_ROT_SECONDS),
    cookedRotTimer: Math.min(
      readNonNegative(raw.cookedRotTimer),
      EGG_ROT_SECONDS,
    ),
    bread: readNonNegative(raw.bread ?? raw.cornbread),
    milk: readNonNegative(raw.milk),
    cheese: readNonNegative(raw.cheese),
    butter: readNonNegative(raw.butter),
    breadRotten: readNonNegative(raw.breadRotten ?? raw.cornbreadRotten),
    milkRotten: readNonNegative(raw.milkRotten),
    cheeseRotten: readNonNegative(raw.cheeseRotten),
    butterRotten: readNonNegative(raw.butterRotten),
    breadRotTimer: Math.min(
      readNonNegative(raw.breadRotTimer ?? raw.cornbreadRotTimer),
      EGG_ROT_SECONDS,
    ),
    milkRotTimer: Math.min(readNonNegative(raw.milkRotTimer), EGG_ROT_SECONDS),
    cheeseRotTimer: Math.min(
      readNonNegative(raw.cheeseRotTimer),
      EGG_ROT_SECONDS,
    ),
    butterRotTimer: Math.min(
      readNonNegative(raw.butterRotTimer),
      EGG_ROT_SECONDS,
    ),
  };
}

function clampStand(stand: QueueStandState, capacity: number): QueueStandState {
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

function readTruckLoad(raw: unknown): {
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
  if (cleanRaw + cleanCooked > PICKUP_TRUCK_CAPACITY) {
    return { loadRaw: 0, loadCooked: 0 };
  }
  return { loadRaw: cleanRaw, loadCooked: cleanCooked };
}

function readEmployee(raw: unknown, fallback: EmployeeState): EmployeeState {
  if (!isRecord(raw)) {
    return fallback;
  }
  return {
    ...fallback,
    carriedRaw: readNonNegative(raw.carriedRaw),
    carriedCooked: readNonNegative(raw.carriedCooked),
    carriedRotten: readNonNegative(raw.carriedRotten),
    carriedRotTimer: Math.min(
      readNonNegative(raw.carriedRotTimer),
      EGG_ROT_SECONDS,
    ),
    carriedWheat: readNonNegative(raw.carriedWheat ?? raw.carriedCorn),
    carriedMilk: readNonNegative(raw.carriedMilk),
    carriedSpecialty: readSpecialtyCarry(raw.carriedSpecialty),
  };
}

function readSpecialtyCarry(
  raw: unknown,
): { product: ProductId; count: number }[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const result: { product: ProductId; count: number }[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) {
      continue;
    }
    const product = entry.product === 'cornbread' ? 'bread' : entry.product;
    if (
      product !== 'bread' &&
      product !== 'milk' &&
      product !== 'cheese' &&
      product !== 'butter'
    ) {
      continue;
    }
    const count = clampInt(entry.count, 0, 99);
    if (count > 0) {
      result.push({ product, count });
    }
  }
  return result;
}

function clampEmployeeCarry(
  employee: EmployeeState,
  capacity: number,
): EmployeeState {
  const rotten = Math.min(employee.carriedRotten, capacity);
  const specialty = employee.carriedSpecialty.reduce(
    (total, item) => total + item.count,
    0,
  );
  const freshCapacity = capacity - rotten - specialty;
  const freshTotal = employee.carriedRaw + employee.carriedCooked;
  if (freshTotal <= freshCapacity) {
    return { ...employee, carriedRotten: rotten };
  }
  const cooked = Math.min(employee.carriedCooked, freshCapacity);
  return {
    ...employee,
    carriedRotten: rotten,
    carriedCooked: cooked,
    carriedRaw: Math.max(
      0,
      Math.min(employee.carriedRaw, freshCapacity - cooked),
    ),
  };
}

function readEmployees(
  raw: unknown,
  fallback: Record<AutomationId, EmployeeState>,
  upgrades: UpgradeLevels,
): Record<AutomationId, EmployeeState> {
  if (!isRecord(raw)) {
    return fallback;
  }
  const employees = {} as Record<AutomationId, EmployeeState>;
  for (const id of AUTOMATION_ORDER) {
    employees[id] = clampEmployeeCarry(
      readEmployee(raw[id], fallback[id]),
      getEmployeeCarryCapacity(upgrades, id),
    );
  }
  return employees;
}

function readPurchaseBanks(raw: unknown): Record<string, number> {
  if (!isRecord(raw)) {
    return {};
  }
  const banks: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw)) {
    const amount = roundCurrency(readNonNegative(value));
    if (amount > 0) {
      banks[key] = amount;
    }
  }
  return banks;
}

function readKitchen(
  raw: unknown,
  derived: ReturnType<typeof getDerivedStats>,
  fallback: KitchenState,
): KitchenState {
  if (!isRecord(raw)) {
    return fallback;
  }
  return {
    ...fallback,
    raw: Math.floor(
      Math.min(readNonNegative(raw.raw), derived.kitchenRawCapacity),
    ),
    cooked: Math.floor(
      Math.min(readNonNegative(raw.cooked), derived.kitchenCookedCapacity),
    ),
    rawRotten: Math.floor(
      Math.min(readNonNegative(raw.rawRotten), derived.kitchenRawCapacity),
    ),
    cookedRotten: Math.floor(
      Math.min(
        readNonNegative(raw.cookedRotten),
        derived.kitchenCookedCapacity,
      ),
    ),
    cookTimer: readNonNegative(raw.cookTimer),
    rawRotTimer: Math.min(readNonNegative(raw.rawRotTimer), EGG_ROT_SECONDS),
    cookedRotTimer: Math.min(
      readNonNegative(raw.cookedRotTimer),
      EGG_ROT_SECONDS,
    ),
    flour: Math.min(
      Math.floor(readNonNegative(raw.flour ?? raw.cornmeal)),
      FLOUR_CAPACITY,
    ),
    flourRotten: Math.min(
      Math.floor(readNonNegative(raw.flourRotten ?? raw.cornmealRotten)),
      FLOUR_CAPACITY,
    ),
    bread: Math.min(
      Math.floor(readNonNegative(raw.bread ?? raw.cornbread)),
      BREAD_CAPACITY,
    ),
    milk: Math.min(
      Math.floor(readNonNegative(raw.milk)),
      DAIRY_PRODUCT_CAPACITY,
    ),
    milkRotten: Math.min(
      Math.floor(readNonNegative(raw.milkRotten)),
      DAIRY_PRODUCT_CAPACITY,
    ),
    cheese: Math.min(
      Math.floor(readNonNegative(raw.cheese)),
      DAIRY_PRODUCT_CAPACITY,
    ),
    butter: Math.min(
      Math.floor(readNonNegative(raw.butter)),
      DAIRY_PRODUCT_CAPACITY,
    ),
    breadRotten: Math.min(
      Math.floor(readNonNegative(raw.breadRotten ?? raw.cornbreadRotten)),
      BREAD_CAPACITY,
    ),
    cheeseRotten: Math.min(
      Math.floor(readNonNegative(raw.cheeseRotten)),
      DAIRY_PRODUCT_CAPACITY,
    ),
    butterRotten: Math.min(
      Math.floor(readNonNegative(raw.butterRotten)),
      DAIRY_PRODUCT_CAPACITY,
    ),
    bakeTimer: readNonNegative(raw.bakeTimer),
    churnTimer: readNonNegative(raw.churnTimer),
    millTimer: readNonNegative(raw.millTimer),
    flourRotTimer: Math.min(
      readNonNegative(raw.flourRotTimer ?? raw.cornmealRotTimer),
      EGG_ROT_SECONDS,
    ),
    breadRotTimer: Math.min(
      readNonNegative(raw.breadRotTimer ?? raw.cornbreadRotTimer),
      EGG_ROT_SECONDS,
    ),
    milkRotTimer: Math.min(readNonNegative(raw.milkRotTimer), EGG_ROT_SECONDS),
    cheeseRotTimer: Math.min(
      readNonNegative(raw.cheeseRotTimer),
      EGG_ROT_SECONDS,
    ),
    butterRotTimer: Math.min(
      readNonNegative(raw.butterRotTimer),
      EGG_ROT_SECONDS,
    ),
  };
}

function readWheatField(raw: unknown): WheatClumpState[] {
  const base = getWheatClumpPositions().map((point, index) => ({
    id: index,
    x: point.x,
    z: point.z,
    regrowTimer: 0,
  }));
  if (!Array.isArray(raw)) {
    return base;
  }
  const timers = new Map<number, number>();
  raw.forEach((entry, index) => {
    if (isRecord(entry) && typeof entry.id === 'number') {
      timers.set(entry.id, readNonNegative(entry.regrowTimer));
    } else {
      timers.set(index, readNonNegative(entry));
    }
  });
  return base.map((clump) => ({
    ...clump,
    regrowTimer: timers.get(clump.id) ?? 0,
  }));
}

function readBuildings(
  raw: unknown,
  initial: GameState,
  hadLegacyKitchen: boolean,
): BuildingsState {
  // Saves from before the barn plot have either no `buildings` object or one
  // without the barn flags while still carrying a `kitchen` object. Treat
  // that as a built barn/scythe/silo so existing farms do not regress.
  const rawIsRecord = isRecord(raw);
  const rawHasBarnFlag =
    rawIsRecord &&
    ('barnBuilt' in raw || 'scythe' in raw || 'bakery' in raw || 'silo' in raw);
  const legacyKitchen = hadLegacyKitchen && !rawHasBarnFlag;
  if (!rawIsRecord) {
    return {
      ...initial.buildings,
      barnBuilt: legacyKitchen,
      scythe: legacyKitchen,
      silo: { ...initial.buildings.silo, built: true },
    };
  }
  const siloRaw = isRecord(raw.silo) ? raw.silo : {};
  const dairyRaw = isRecord(raw.dairy) ? raw.dairy : {};
  // The silo is pre-built at level 1 on modern maps. Normalize legacy saves
  // whose silo was still unbuilt so existing farms are not blocked by the
  // starter gating change; a saved level is kept when valid (at least 1).
  const siloBuilt = true;
  const siloLevel = clampInt(siloRaw.level, 1, SILO_MAX_LEVEL);
  const dairyBuilt = dairyRaw.built === true;
  const dairyLevel = dairyBuilt
    ? clampInt(dairyRaw.level, 1, DAIRY_MAX_LEVEL)
    : 1;
  return {
    chickenArea: raw.chickenArea === true,
    chickenBank: roundCurrency(readNonNegative(raw.chickenBank)),
    barnBuilt: raw.barnBuilt === true || legacyKitchen,
    barnBank: roundCurrency(readNonNegative(raw.barnBank)),
    scythe: raw.scythe === true || legacyKitchen,
    bakery: raw.bakery === true,
    bakeryBank: roundCurrency(readNonNegative(raw.bakeryBank)),
    silo: {
      built: siloBuilt,
      wheat: Math.min(
        readNonNegative(siloRaw.wheat ?? siloRaw.corn),
        getSiloCapacity(siloLevel),
      ),
      level: siloLevel,
      bank: roundCurrency(readNonNegative(siloRaw.bank)),
    },
    dairy: {
      built: dairyBuilt,
      cows: clampInt(dairyRaw.cows, 0, MAX_COWS),
      milk: Math.min(
        readNonNegative(dairyRaw.milk),
        getDairyCapacity(dairyLevel),
      ),
      level: dairyLevel,
      bank: roundCurrency(readNonNegative(dairyRaw.bank)),
      fillTimer: readNonNegative(dairyRaw.fillTimer),
    },
    wheatField: readWheatField(raw.wheatField ?? raw.cornfield),
  };
}

function reseedCustomers(customers: CustomerState[]): CustomerState[] {
  let queuedIndex = 0;
  return customers.map((customer) => {
    if (customer.phase === 'leaving') {
      return {
        ...customer,
        x: FARM_LAYOUT.market.x,
        z: FARM_LAYOUT.market.z + 1,
        facing: Math.PI,
      };
    }
    const slot = getQueueSlot(queuedIndex);
    queuedIndex += 1;
    return {
      ...customer,
      phase: 'waiting',
      x: slot.x,
      z: slot.z,
      facing: Math.PI,
    };
  });
}

function seedEmployeesForGrid(
  saved: Record<AutomationId, EmployeeState>,
  fallback: Record<AutomationId, EmployeeState>,
): Record<AutomationId, EmployeeState> {
  const seeded = {} as Record<AutomationId, EmployeeState>;
  for (const id of AUTOMATION_ORDER) {
    const current = saved[id] ?? fallback[id];
    const home = fallback[id];
    seeded[id] = {
      ...current,
      x: home.x,
      z: home.z,
      facing: 0,
      goal: 'idle',
      targetCoop: 0,
      rottenSource: null,
      destination: null,
      path: [],
      wheatTarget: -1,
      timer: 0,
    };
  }
  return seeded;
}

function readLamps(raw: unknown, fallback: boolean[]): boolean[] {
  if (!Array.isArray(raw)) {
    return fallback;
  }
  return fallback.map((_, index) => raw[index] === true);
}

// v2/v3 used the older corn/queue/farmhand shape and v4 had a pre-built coop;
// the parser normalizes them to the current v5 state instead of discarding
// progression.
const LEGACY_SAVE_VERSIONS: readonly number[] = [2, 3, 4];

function isSupportedSaveVersion(value: unknown): boolean {
  return (
    value === EGG_TOWER_SAVE_VERSION ||
    LEGACY_SAVE_VERSIONS.includes(value as number)
  );
}

/**
 * Loads and migrates a saved farm state. Any invalid or missing field falls
 * back to the fresh-state default so a stale or hand-edited save can never
 * break the simulation.
 */
export function parseSavedState(raw: unknown): GameState {
  const initial = createInitialState();
  if (!isRecord(raw) || !isSupportedSaveVersion(raw.version)) {
    return initial;
  }

  const upgrades = readUpgrades(raw.upgrades);
  const derived = getDerivedStats(upgrades);
  const elapsed = readNonNegative(raw.elapsed);
  const stats = readStats(raw.stats, initial.stats);
  const restoredBuildings = readBuildings(
    raw.buildings,
    initial,
    raw.kitchen !== undefined,
  );
  const restoredCoops = readCoops(raw.coops, initial.coops);
  // Migrate legacy coops into a built chicken area so old farms keep their
  // hens, eggs, levels and banks. A save only counts as having a chicken area
  // when it actually had a built area or an unlocked coop; a fresh v5 save that
  // never bought one stays without a flock.
  const migratedChickenArea = resolveLegacyChickenArea(
    restoredBuildings,
    restoredCoops,
    raw.version,
  );
  const migratedCoops = restoredCoops.map((coop, index) => ({
    ...coop,
    unlocked: migratedChickenArea && index === 0,
    hens: migratedChickenArea && index === 0 ? coop.hens : 0,
  }));
  const migratedBuildings = migratedChickenArea
    ? { ...restoredBuildings, chickenArea: true }
    : restoredBuildings;

  return {
    ...initial,
    upgrades,
    automation: readAutomation(raw.automation),
    employees: seedEmployeesForGrid(
      readEmployees(raw.employees, initial.employees, upgrades),
      initial.employees,
    ),
    purchaseBanks: readPurchaseBanks(raw.purchaseBanks),
    purchaseDwell: null,
    coins: roundCurrency(readFinite(raw.coins)),
    gameOver: raw.gameOver === true,
    // `skyscraperLevel` is the legacy persisted key for the data-center level.
    dataCenterLevel: clampInt(
      raw.dataCenterLevel ?? raw.skyscraperLevel,
      0,
      DATA_CENTER_MAX_LEVEL,
    ),
    cheats: {
      godMode: isRecord(raw.cheats) && raw.cheats.godMode === true,
      debugPaths: isRecord(raw.cheats) && raw.cheats.debugPaths === true,
      timeOverride:
        isRecord(raw.cheats) &&
        (raw.cheats.timeOverride === 'midnight' ||
          raw.cheats.timeOverride === 'noon')
          ? raw.cheats.timeOverride
          : null,
      cheated: isRecord(raw.cheats) && raw.cheats.cheated === true,
    },
    elapsed,
    rngState:
      typeof raw.rngState === 'number' && Number.isFinite(raw.rngState)
        ? raw.rngState >>> 0
        : INITIAL_RNG_SEED,
    loans: readLoans(raw.loans, raw.loan),
    explosions: readExplosions(raw.explosions),
    accounting: readAccounting(raw.accounting),
    lamps: readLamps(raw.lamps, initial.lamps),
    marketingRemaining: readNonNegative(raw.marketingRemaining),
    stats,
    statsHistory: readStatsHistory(raw.statsHistory, stats, elapsed),
    coops: migratedCoops,
    weasels: [],
    nextWeaselTimer:
      raw.nextWeaselTimer === undefined
        ? initial.nextWeaselTimer
        : readNonNegative(raw.nextWeaselTimer),
    nextWeaselId: Math.max(
      initial.nextWeaselId,
      clampInt(raw.nextWeaselId, 1, 999999),
    ),
    kitchen: readKitchen(raw.kitchen, derived, initial.kitchen),
    buildings: migratedBuildings,
    market: isRecord(raw.market)
      ? {
          ...initial.market,
          nextCustomerTimer: readNonNegative(raw.market.nextCustomerTimer),
          nextCustomerId: Math.max(
            initial.market.nextCustomerId,
            clampInt(raw.market.nextCustomerId, 1, 999999),
          ),
          customers: reseedCustomers(
            readCustomers(raw.market.customers, initial, derived),
          ),
          stand: clampStand(
            readStand(raw.market.stand, initial),
            derived.queueStandCapacity,
          ),
        }
      : initial.market,
    // Transient world coordinates are re-seeded for the tile-grid map so a
    // legacy save can never place the worker, truck or customers inside new
    // building footprints. The truck's simulated load is not transient: workers
    // already spent carrying capacity on it, so keep its raw/cooked split and
    // let the next arrival pay it out.
    truck: {
      ...initial.truck,
      ...readTruckLoad(raw.truck),
    },
    worker: isRecord(raw.worker)
      ? {
          ...initial.worker,
          x: FARM_LAYOUT.workerStart.x,
          z: FARM_LAYOUT.workerStart.z,
          facing: readCoordinate(raw.worker.facing),
          handPickTimer: 0,
          handPickTarget: -1,
          carriedRaw: readNonNegative(raw.worker.carriedRaw),
          carriedCooked: readNonNegative(raw.worker.carriedCooked),
          carriedRotten: readNonNegative(raw.worker.carriedRotten),
          carriedRotTimer: Math.min(
            readNonNegative(raw.worker.carriedRotTimer),
            EGG_ROT_SECONDS,
          ),
          carriedWheat: readNonNegative(
            raw.worker.carriedWheat ?? raw.worker.carriedCorn,
          ),
          carriedMilk: readNonNegative(raw.worker.carriedMilk),
        }
      : initial.worker,
  };
}
