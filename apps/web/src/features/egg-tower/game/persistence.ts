import type { AutomationId } from './config';
import {
  COOP_PLOT_COSTS,
  COOP_UPGRADE_MAX_LEVEL,
  CUSTOMER_COLOR_COUNT,
  EGG_TOWER_MAX_UPGRADE_LEVEL,
  getCoopEggCapacity,
  getDerivedStats,
  getHenCapacity,
  KITCHEN_MAX_LEVEL,
  LOAN_PRINCIPAL,
  SKYSCRAPER_MAX_LEVEL,
} from './config';
import { roundCurrency } from './economy';
import { INITIAL_RNG_SEED } from './rng';
import { createInitialState } from './simulation';
import type {
  AccountingState,
  AutomationState,
  CoopState,
  CustomerPhase,
  CustomerState,
  EmployeeGoal,
  EmployeeState,
  GameState,
  LoanState,
  UpgradeLevels,
  WeaselState,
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
  if (!isRecord(raw)) {
    return { worker: 1, market: 1, kitchen: 1, queue: 1 };
  }
  return {
    worker: clampInt(raw.worker, 1, EGG_TOWER_MAX_UPGRADE_LEVEL),
    market: clampInt(raw.market, 1, EGG_TOWER_MAX_UPGRADE_LEVEL),
    kitchen: clampInt(raw.kitchen, 1, KITCHEN_MAX_LEVEL),
    queue: clampInt(raw.queue, 1, EGG_TOWER_MAX_UPGRADE_LEVEL),
  };
}

function readAutomation(raw: unknown): AutomationState {
  if (!isRecord(raw)) {
    return { autoCollector: false, autoCook: false, marketRunner: false };
  }
  return {
    autoCollector: raw.autoCollector === true,
    autoCook: raw.autoCook === true,
    marketRunner: raw.marketRunner === true,
  };
}

function readLoan(raw: unknown, initial: LoanState): LoanState {
  if (!isRecord(raw)) {
    return initial;
  }
  const remaining = Math.min(
    LOAN_PRINCIPAL,
    roundCurrency(readNonNegative(raw.remaining)),
  );
  const paid = Math.min(
    LOAN_PRINCIPAL,
    roundCurrency(readNonNegative(raw.paid)),
  );
  return {
    remaining,
    paid: Math.min(paid, roundCurrency(LOAN_PRINCIPAL - remaining)),
    milestonesReached: clampInt(raw.milestonesReached, 0, 4),
  };
}

function readAccounting(raw: unknown): AccountingState {
  if (!isRecord(raw)) {
    return {
      timer: 0,
      feedUnpaid: false,
      payrollUnpaid: false,
      negativeStreak: 0,
    };
  }
  return {
    timer: readNonNegative(raw.timer),
    feedUnpaid: raw.feedUnpaid === true,
    payrollUnpaid: raw.payrollUnpaid === true,
    negativeStreak: clampInt(raw.negativeStreak, 0, 3),
  };
}

function readStats(raw: unknown, fallback: GameState['stats']) {
  if (!isRecord(raw)) {
    return fallback;
  }
  return {
    eggsLaid: readNonNegative(raw.eggsLaid),
    eggsCollected: readNonNegative(raw.eggsCollected),
    eggsCooked: readNonNegative(raw.eggsCooked),
    eggsSold: readNonNegative(raw.eggsSold),
    coinsEarned: readNonNegative(raw.coinsEarned),
    upgradesBought: readNonNegative(raw.upgradesBought),
    customersServed: readNonNegative(raw.customersServed),
    chickensLost: readNonNegative(raw.chickensLost),
  };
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
      unlocked: saved.unlocked === true || coop.unlocked,
      hens: clampInt(saved.hens, 0, getHenCapacity(quotaLevel)),
      eggs: Math.floor(
        Math.min(readNonNegative(saved.eggs), getCoopEggCapacity(storageLevel)),
      ),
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
  return {
    id: Math.max(1, clampInt(raw.id, 1, 999999)),
    colorIndex: clampInt(raw.colorIndex, 0, CUSTOMER_COLOR_COUNT - 1),
    phase,
    x: readCoordinate(raw.x),
    z: readCoordinate(raw.z),
    facing: readCoordinate(raw.facing),
    demand,
    remaining: isPending ? clampInt(raw.remaining, 0, demand) : 0,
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

function readStand(raw: unknown, initial: GameState) {
  if (!isRecord(raw)) {
    return initial.market.stand;
  }
  return {
    raw: readNonNegative(raw.raw),
    cooked: readNonNegative(raw.cooked),
  };
}

function clampStand(
  stand: { raw: number; cooked: number },
  capacity: number,
): { raw: number; cooked: number } {
  const total = stand.raw + stand.cooked;
  if (total <= capacity) {
    return {
      raw: Math.floor(stand.raw),
      cooked: Math.floor(stand.cooked),
    };
  }
  const raw = Math.min(Math.floor(stand.raw), capacity);
  return {
    raw,
    cooked: Math.max(0, Math.min(Math.floor(stand.cooked), capacity - raw)),
  };
}

const EMPLOYEE_GOALS: readonly EmployeeGoal[] = [
  'idle',
  'collect',
  'deliver-kitchen',
  'deliver-stand',
];

function readEmployeeGoal(value: unknown): EmployeeGoal {
  return EMPLOYEE_GOALS.includes(value as EmployeeGoal)
    ? (value as EmployeeGoal)
    : 'idle';
}

function readEmployee(raw: unknown, fallback: EmployeeState): EmployeeState {
  if (!isRecord(raw)) {
    return fallback;
  }
  const path: { x: number; z: number }[] = [];
  if (Array.isArray(raw.path)) {
    raw.path.forEach((point) => {
      if (isRecord(point)) {
        path.push({
          x: readCoordinate(point.x),
          z: readCoordinate(point.z),
        });
      }
    });
  }
  return {
    ...fallback,
    x: readCoordinate(raw.x),
    z: readCoordinate(raw.z),
    facing: readCoordinate(raw.facing),
    goal: readEmployeeGoal(raw.goal),
    targetCoop: clampInt(raw.targetCoop, 0, 99),
    path: path.slice(0, 8),
    carriedRaw: readNonNegative(raw.carriedRaw),
    carriedCooked: readNonNegative(raw.carriedCooked),
    timer: readNonNegative(raw.timer),
  };
}

function clampEmployeeCarry(
  employee: EmployeeState,
  capacity: number,
): EmployeeState {
  const total = employee.carriedRaw + employee.carriedCooked;
  if (total <= capacity) {
    return employee;
  }
  const cooked = Math.min(employee.carriedCooked, capacity);
  return {
    ...employee,
    carriedCooked: cooked,
    carriedRaw: Math.max(0, Math.min(employee.carriedRaw, capacity - cooked)),
  };
}

function readEmployees(
  raw: unknown,
  fallback: Record<AutomationId, EmployeeState>,
  capacity: number,
): Record<AutomationId, EmployeeState> {
  if (!isRecord(raw)) {
    return fallback;
  }
  return {
    autoCollector: clampEmployeeCarry(
      readEmployee(raw.autoCollector, fallback.autoCollector),
      capacity,
    ),
    autoCook: clampEmployeeCarry(
      readEmployee(raw.autoCook, fallback.autoCook),
      capacity,
    ),
    marketRunner: clampEmployeeCarry(
      readEmployee(raw.marketRunner, fallback.marketRunner),
      capacity,
    ),
  };
}

function readWeasels(raw: unknown): WeaselState[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const weasels: WeaselState[] = [];
  raw.forEach((entry, index) => {
    if (!isRecord(entry)) {
      return;
    }
    const phase = entry.phase === 'fleeing' ? 'fleeing' : 'approaching';
    weasels.push({
      id: clampInt(entry.id, 1, 999999) || index + 1,
      x: readCoordinate(entry.x),
      z: readCoordinate(entry.z),
      facing: readCoordinate(entry.facing),
      phase,
      targetCoop: clampInt(entry.targetCoop, 0, 3),
    });
  });
  return weasels.slice(0, 4);
}

function readPurchaseDwell(raw: unknown): GameState['purchaseDwell'] {
  if (!isRecord(raw) || typeof raw.stationId !== 'string') {
    return null;
  }
  return {
    stationId: raw.stationId.slice(0, 64),
    elapsed: Math.min(readNonNegative(raw.elapsed), 3600),
  };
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

/**
 * Loads and migrates a saved farm state. Any invalid or missing field falls
 * back to the fresh-state default so a stale or hand-edited save can never
 * break the simulation.
 */
export function parseSavedState(raw: unknown): GameState {
  const initial = createInitialState();
  if (!isRecord(raw) || raw.version !== 2) {
    return initial;
  }

  const upgrades = readUpgrades(raw.upgrades);
  const derived = getDerivedStats(upgrades);
  const restoredCoops = readCoops(raw.coops, initial.coops).map(
    (coop, index) => {
      const unlocked = coop.unlocked || COOP_PLOT_COSTS[index] === 0;
      return {
        ...coop,
        unlocked,
        hens: unlocked ? coop.hens : 0,
      };
    },
  );

  return {
    ...initial,
    upgrades,
    automation: readAutomation(raw.automation),
    employees: readEmployees(
      raw.employees,
      initial.employees,
      derived.employeeCapacity,
    ),
    purchaseBanks: readPurchaseBanks(raw.purchaseBanks),
    purchaseDwell: readPurchaseDwell(raw.purchaseDwell),
    coins: roundCurrency(readFinite(raw.coins)),
    gameOver: raw.gameOver === true,
    skyscraperLevel: clampInt(raw.skyscraperLevel, 0, SKYSCRAPER_MAX_LEVEL),
    cheats: {
      godMode: isRecord(raw.cheats) && raw.cheats.godMode === true,
      debugPaths: isRecord(raw.cheats) && raw.cheats.debugPaths === true,
      cheated: isRecord(raw.cheats) && raw.cheats.cheated === true,
    },
    elapsed: readNonNegative(raw.elapsed),
    rngState:
      typeof raw.rngState === 'number' && Number.isFinite(raw.rngState)
        ? raw.rngState >>> 0
        : INITIAL_RNG_SEED,
    loan: readLoan(raw.loan, initial.loan),
    accounting: readAccounting(raw.accounting),
    stats: readStats(raw.stats, initial.stats),
    coops: restoredCoops,
    weasels: readWeasels(raw.weasels),
    nextWeaselTimer:
      raw.nextWeaselTimer === undefined
        ? initial.nextWeaselTimer
        : readNonNegative(raw.nextWeaselTimer),
    nextWeaselId: Math.max(
      initial.nextWeaselId,
      clampInt(raw.nextWeaselId, 1, 999999),
    ),
    kitchen: isRecord(raw.kitchen)
      ? {
          raw: Math.floor(
            Math.min(
              readNonNegative(raw.kitchen.raw),
              derived.kitchenRawCapacity,
            ),
          ),
          cooked: Math.floor(
            Math.min(
              readNonNegative(raw.kitchen.cooked),
              derived.kitchenCookedCapacity,
            ),
          ),
          cookTimer: readNonNegative(raw.kitchen.cookTimer),
        }
      : initial.kitchen,
    market: isRecord(raw.market)
      ? {
          ...initial.market,
          nextCustomerTimer: readNonNegative(raw.market.nextCustomerTimer),
          nextCustomerId: Math.max(
            initial.market.nextCustomerId,
            clampInt(raw.market.nextCustomerId, 1, 999999),
          ),
          customers: readCustomers(raw.market.customers, initial, derived),
          stand: clampStand(
            readStand(raw.market.stand, initial),
            derived.queueStandCapacity,
          ),
        }
      : initial.market,
    worker: isRecord(raw.worker)
      ? {
          ...initial.worker,
          x: readCoordinate(raw.worker.x),
          z: readCoordinate(raw.worker.z),
          facing: readCoordinate(raw.worker.facing),
          carriedRaw: readNonNegative(raw.worker.carriedRaw),
          carriedCooked: readNonNegative(raw.worker.carriedCooked),
        }
      : initial.worker,
  };
}
