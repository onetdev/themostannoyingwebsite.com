import { DAWN, wrapTimeOfDay } from './clock';
import {
  AUTOMATION_ORDER,
  type AutomationId,
  BREAD_CAPACITY,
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
  getCoopEggCapacityForBuildings,
  getDerivedStats,
  getEmployeeCarryCapacity,
  getHenCapacity,
  getMilkStorageCapacity,
  getQueueSlot,
  getSiloCapacity,
  getTrashCapacity,
  getWheatClumpPositions,
  HALF_DAY_SECONDS,
  LOAN_OFFER_ORDER,
  LOAN_OFFERS,
  MAX_COWS,
  PICKUP_TRUCK_CAPACITY,
  POND_FEED_COOLDOWN_SECONDS,
  SILO_MAX_LEVEL,
  TOTAL_GOALS,
  TRASH_MAX_LEVEL,
  UPGRADE_DEFINITIONS,
  type UpgradeId,
} from './config';
import { roundCurrency } from './economy';
import { DEFAULT_ISLAND_SEED } from './layout/island-layout';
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
  PondFeedState,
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
  const automation = createDefaultAutomation();
  if (!isRecord(raw)) {
    return automation;
  }
  for (const id of AUTOMATION_ORDER) {
    automation[id] = raw[id] === true;
  }
  // The harvester machine flag lives beside the hires; it is owned by the
  // `harvester` upgrade track but can be reset separately (firing the machine).
  automation.harvester = raw.harvester === true;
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

function readLoans(rawLoans: unknown): LoanState[] {
  if (!Array.isArray(rawLoans)) {
    return [];
  }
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
      payrollUnpaid: false,
      negativeStreak: 0,
      incomeToday: 0,
      expenseToday: 0,
    };
  }
  return {
    payrollUnpaid: raw.payrollUnpaid === true,
    negativeStreak: clampInt(raw.negativeStreak, 0, 3),
    incomeToday: readNonNegative(raw.incomeToday),
    expenseToday: readNonNegative(raw.expenseToday),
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
    wheatHarvested: readNonNegative(raw.wheatHarvested),
    breadBaked: readNonNegative(raw.breadBaked),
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
 * Reads the packed one-hour stat history. A missing or malformed history
 * starts a fresh baseline from the saved counters instead of inventing a
 * misleading line back to zero.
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

function readCoops(
  raw: unknown,
  fallback: CoopState[],
  buildings: GameState['buildings'],
  coopLevel: number,
): CoopState[] {
  if (!Array.isArray(raw)) {
    return fallback;
  }
  const savedCoops = new Map<string, Record<string, unknown>>();
  for (const entry of raw) {
    if (isRecord(entry) && typeof entry.id === 'string') {
      savedCoops.set(entry.id, entry);
    }
  }
  const eggCapacity = getCoopEggCapacityForBuildings(buildings);
  const henCapacity = getHenCapacity(coopLevel);

  return fallback.map((coop) => {
    const saved = savedCoops.get(coop.id);
    if (!saved) {
      return coop;
    }
    return {
      ...coop,
      unlocked: saved.unlocked === true,
      hens: clampInt(saved.hens, 0, henCapacity),
      eggs: Math.floor(Math.min(readNonNegative(saved.eggs), eggCapacity)),
      rotten: Math.floor(Math.min(readNonNegative(saved.rotten), eggCapacity)),
      rotTimer: Math.min(readNonNegative(saved.rotTimer), EGG_ROT_SECONDS),
      layTimer: readNonNegative(saved.layTimer),
      bank: roundCurrency(readNonNegative(saved.bank)),
    };
  });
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

// Only products customers can actually order; saves that name other goods fall
// back to rawEgg instead of producing an unservable line.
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
    carriedWheat: readNonNegative(raw.carriedWheat),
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
    const product = entry.product;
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

/** Employee records: the hired crew plus the harvester machine. */
const EMPLOYEE_IDS: readonly AutomationId[] = [
  ...AUTOMATION_ORDER,
  'harvester',
];

function readEmployees(
  raw: unknown,
  fallback: Record<AutomationId, EmployeeState>,
  upgrades: UpgradeLevels,
): Record<AutomationId, EmployeeState> {
  if (!isRecord(raw)) {
    return fallback;
  }
  const employees = {} as Record<AutomationId, EmployeeState>;
  for (const id of EMPLOYEE_IDS) {
    employees[id] = clampEmployeeCarry(
      readEmployee(raw[id], fallback[id]),
      getEmployeeCarryCapacity(upgrades, id),
    );
  }
  return employees;
}

/** Renamed station ids whose partially banked pads must survive a save load. */
const PURCHASE_BANK_KEY_ALIASES: Record<string, string> = {
  'datacenter-story': 'datacenter-block',
};

function readPurchaseBanks(raw: unknown): Record<string, number> {
  if (!isRecord(raw)) {
    return {};
  }
  const banks: Record<string, number> = {};
  for (const [rawKey, value] of Object.entries(raw)) {
    const key = PURCHASE_BANK_KEY_ALIASES[rawKey] ?? rawKey;
    const amount = roundCurrency(readNonNegative(value));
    if (amount > 0) {
      banks[key] = (banks[key] ?? 0) + amount;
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
    flour: Math.min(Math.floor(readNonNegative(raw.flour)), FLOUR_CAPACITY),
    flourRotten: Math.min(
      Math.floor(readNonNegative(raw.flourRotten)),
      FLOUR_CAPACITY,
    ),
    bread: Math.min(Math.floor(readNonNegative(raw.bread)), BREAD_CAPACITY),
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
      Math.floor(readNonNegative(raw.breadRotten)),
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
      readNonNegative(raw.flourRotTimer),
      EGG_ROT_SECONDS,
    ),
    breadRotTimer: Math.min(
      readNonNegative(raw.breadRotTimer),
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

function readWheatField(): WheatClumpState[] {
  return getWheatClumpPositions().map((point, index) => ({
    id: index,
    x: point.x,
    z: point.z,
    regrowTimer: 0,
  }));
}

function readBuildings(
  raw: unknown,
  initial: GameState,
  trashUpgradeLevel: number,
): BuildingsState {
  if (!isRecord(raw)) {
    return initial.buildings;
  }
  const siloRaw = isRecord(raw.silo) ? raw.silo : {};
  const dairyRaw = isRecord(raw.dairy) ? raw.dairy : {};
  const trashRaw = isRecord(raw.trash) ? raw.trash : {};
  const storageFlags = {
    eggStorage1: raw.eggStorage1 === true,
    eggStorage2: raw.eggStorage2 === true,
    breadStorage1: raw.breadStorage1 === true,
    breadStorage2: raw.breadStorage2 === true,
    milkStorage1: raw.milkStorage1 === true,
    milkStorage2: raw.milkStorage2 === true,
  };
  const siloLevel = clampInt(siloRaw.level, 1, SILO_MAX_LEVEL);
  const trashLevel = clampInt(trashRaw.level, 1, TRASH_MAX_LEVEL);
  return {
    chickenArea: raw.chickenArea === true,
    chickenBank: roundCurrency(readNonNegative(raw.chickenBank)),
    barnBuilt: raw.barnBuilt === true,
    barnBank: roundCurrency(readNonNegative(raw.barnBank)),
    scythe: raw.scythe === true,
    bakery: raw.bakery === true,
    bakeryBank: roundCurrency(readNonNegative(raw.bakeryBank)),
    coldCellar: raw.coldCellar === true,
    // The silo is pre-built at level 1 on the current map.
    silo: {
      built: true,
      wheat: Math.min(
        readNonNegative(siloRaw.wheat),
        getSiloCapacity(siloLevel),
      ),
      level: siloLevel,
      bank: roundCurrency(readNonNegative(siloRaw.bank)),
    },
    dairy: {
      built: dairyRaw.built === true,
      cows: clampInt(dairyRaw.cows, 0, MAX_COWS),
      milk: Math.min(
        readNonNegative(dairyRaw.milk),
        getMilkStorageCapacity(storageFlags),
      ),
      level: clampInt(dairyRaw.level, 1, DAIRY_MAX_LEVEL),
      bank: roundCurrency(readNonNegative(dairyRaw.bank)),
      fillTimer: readNonNegative(dairyRaw.fillTimer),
    },
    wellBuilt: raw.wellBuilt === true,
    dogHouseBuilt: raw.dogHouseBuilt === true,
    pierBuilt: raw.pierBuilt === true,
    pondDuck: raw.pondDuck === true,
    pondFish: raw.pondFish === true,
    ...storageFlags,
    trash: {
      level: trashLevel,
      units: clampInt(trashRaw.units, 0, getTrashCapacity(trashUpgradeLevel)),
    },
    wheatField: readWheatField(),
  };
}

function readPondFeed(raw: unknown): PondFeedState {
  if (!isRecord(raw)) {
    return { elapsed: 0, cooldown: 0 };
  }
  return {
    elapsed: readNonNegative(raw.elapsed),
    cooldown: Math.min(
      readNonNegative(raw.cooldown),
      POND_FEED_COOLDOWN_SECONDS,
    ),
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
  for (const id of EMPLOYEE_IDS) {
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

function readCheats(raw: unknown): GameState['cheats'] {
  const cheats = isRecord(raw) ? raw : {};
  const timeOverride =
    cheats.timeOverride === 'midnight' || cheats.timeOverride === 'noon'
      ? cheats.timeOverride
      : null;
  return {
    godMode: cheats.godMode === true,
    debugPaths: cheats.debugPaths === true,
    timeOverride,
    wireframe: cheats.wireframe === true,
    cheated: cheats.cheated === true,
  };
}

function readClock(raw: unknown): {
  elapsed: number;
  timeOfDay: number;
  day: number;
} {
  const source = isRecord(raw) ? raw : {};
  const timeOfDay =
    typeof source.timeOfDay === 'number' && Number.isFinite(source.timeOfDay)
      ? wrapTimeOfDay(source.timeOfDay)
      : DAWN;
  return {
    elapsed: readNonNegative(source.elapsed),
    timeOfDay,
    day: Math.max(1, clampInt(source.day, 1, 9_999_999)),
  };
}

/**
 * Loads a saved farm state. Only the current fresh v6 shape is accepted;
 * anything older, malformed or missing falls back to a fresh
 * `createInitialState()` farm so a stale or hand-edited save can never break
 * the simulation.
 */
export function parseSavedState(raw: unknown): GameState {
  const initial = createInitialState();
  if (!isRecord(raw) || raw.version !== EGG_TOWER_SAVE_VERSION) {
    return initial;
  }

  const upgrades = readUpgrades(raw.upgrades);
  const derived = getDerivedStats(upgrades);
  const { elapsed, timeOfDay, day } = readClock(raw);
  const stats = readStats(raw.stats, initial.stats);
  const buildings = readBuildings(raw.buildings, initial, upgrades.trash);
  // The coop only exists once the chicken area was bought; keep the flag the
  // single source of truth even if the saved coop flags disagree.
  const coops = readCoops(
    raw.coops,
    initial.coops,
    buildings,
    upgrades.coop,
  ).map((coop) => ({
    ...coop,
    unlocked: buildings.chickenArea && coop.unlocked,
  }));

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
    dataCenterLevel: clampInt(raw.dataCenterLevel, 0, DATA_CENTER_MAX_LEVEL),
    cheats: readCheats(raw.cheats),
    elapsed,
    timeOfDay,
    day,
    rngState:
      typeof raw.rngState === 'number' && Number.isFinite(raw.rngState)
        ? raw.rngState >>> 0
        : INITIAL_RNG_SEED,
    islandSeed:
      typeof raw.islandSeed === 'number' &&
      Number.isFinite(raw.islandSeed) &&
      raw.islandSeed >= 0
        ? raw.islandSeed >>> 0
        : DEFAULT_ISLAND_SEED,
    loans: readLoans(raw.loans),
    explosions: readExplosions(raw.explosions),
    accounting: readAccounting(raw.accounting),
    lamps: readLamps(raw.lamps, initial.lamps),
    pondFeed: readPondFeed(raw.pondFeed),
    marketingRemaining: readNonNegative(raw.marketingRemaining),
    requestTruckCooldown: Math.min(
      readNonNegative(raw.requestTruckCooldown),
      HALF_DAY_SECONDS,
    ),
    stats,
    statsHistory: readStatsHistory(raw.statsHistory, stats, elapsed),
    goalsCompleted: clampInt(raw.goalsCompleted, 0, TOTAL_GOALS),
    coops,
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
    buildings,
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
    // save can never place the worker, truck or customers inside building
    // footprints. The truck's simulated load is not transient: workers
    // already spent carrying capacity on it, so keep its raw/cooked split and
    // let the next arrival pay it out.
    truck: {
      ...initial.truck,
      ...readTruckLoad(raw.truck),
    },
    worker: isRecord(raw.worker)
      ? {
          ...initial.worker,
          x: FARM_LAYOUT.playerSpawn.x,
          z: FARM_LAYOUT.playerSpawn.z,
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
          carriedWheat: readNonNegative(raw.worker.carriedWheat),
          carriedMilk: readNonNegative(raw.worker.carriedMilk),
        }
      : initial.worker,
  };
}
