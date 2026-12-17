import {
  EGG_TOWER_MAX_UPGRADE_LEVEL,
  EGG_TOWER_SAVE_KEY,
  getDerivedStats,
} from './config';
import { createInitialState } from './simulation';
import type {
  AutomationState,
  CoopState,
  CustomerState,
  GameState,
  UpgradeLevels,
} from './types';

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampInt(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return min;
  }
  return Math.min(Math.max(Math.round(value), min), max);
}

function readNonNegative(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(value, 0);
}

function readUpgrades(raw: unknown): UpgradeLevels {
  if (!isRecord(raw)) {
    return { coop: 1, worker: 1, market: 1, kitchen: 1 };
  }
  return {
    coop: clampInt(raw.coop, 1, EGG_TOWER_MAX_UPGRADE_LEVEL),
    worker: clampInt(raw.worker, 1, EGG_TOWER_MAX_UPGRADE_LEVEL),
    market: clampInt(raw.market, 1, EGG_TOWER_MAX_UPGRADE_LEVEL),
    kitchen: clampInt(raw.kitchen, 1, EGG_TOWER_MAX_UPGRADE_LEVEL),
  };
}

function readAutomation(raw: unknown): AutomationState {
  if (!isRecord(raw)) {
    return {
      autoCollector: false,
      autoCook: false,
      marketRunner: false,
      collectorTimer: 0,
      runnerTimer: 0,
    };
  }
  return {
    autoCollector: raw.autoCollector === true,
    autoCook: raw.autoCook === true,
    marketRunner: raw.marketRunner === true,
    collectorTimer: readNonNegative(raw.collectorTimer),
    runnerTimer: readNonNegative(raw.runnerTimer),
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
    return {
      ...coop,
      eggs: readNonNegative(saved.eggs),
      layTimer: readNonNegative(saved.layTimer),
    };
  });
}

function readCustomer(raw: unknown, fallback: CustomerState): CustomerState {
  if (!isRecord(raw)) {
    return fallback;
  }
  const demand = Math.max(1, clampInt(raw.demand, 1, 999));
  const waiting = raw.waiting === true;
  const remaining = waiting ? clampInt(raw.remaining, 0, demand) : 0;
  return {
    id: Math.max(1, clampInt(raw.id, 1, 999999)),
    colorIndex: clampInt(raw.colorIndex, 0, 3),
    demand,
    remaining,
    waiting,
  };
}

/**
 * Loads and migrates a saved farm state. Any invalid or missing field falls
 * back to the fresh-state default so a stale or hand-edited save can never
 * break the simulation.
 */
export function parseSavedState(raw: unknown): GameState {
  const initial = createInitialState();
  if (!isRecord(raw) || raw.version !== 1) {
    return initial;
  }

  const upgrades = readUpgrades(raw.upgrades);
  const activeCoopCount = getDerivedStats(upgrades).activeCoopCount;
  const restoredCoops = readCoops(raw.coops, initial.coops).map(
    (coop, index) => ({
      ...coop,
      unlocked: index < activeCoopCount,
    }),
  );

  return {
    ...initial,
    upgrades,
    automation: readAutomation(raw.automation),
    coins: readNonNegative(raw.coins),
    elapsed: readNonNegative(raw.elapsed),
    stats: readStats(raw.stats, initial.stats),
    coops: restoredCoops,
    kitchen: isRecord(raw.kitchen)
      ? {
          raw: readNonNegative(raw.kitchen.raw),
          cooked: readNonNegative(raw.kitchen.cooked),
          cookTimer: readNonNegative(raw.kitchen.cookTimer),
        }
      : initial.kitchen,
    market: isRecord(raw.market)
      ? {
          ...initial.market,
          nextCustomerTimer: readNonNegative(raw.market.nextCustomerTimer),
          customer: readCustomer(raw.market.customer, initial.market.customer),
        }
      : initial.market,
    worker: isRecord(raw.worker)
      ? {
          ...initial.worker,
          carriedRaw: readNonNegative(raw.worker.carriedRaw),
          carriedCooked: readNonNegative(raw.worker.carriedCooked),
        }
      : initial.worker,
  };
}

export function loadSavedState(storage?: StorageLike): GameState {
  const target =
    storage ??
    (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) {
    return createInitialState();
  }

  try {
    const raw = target.getItem(EGG_TOWER_SAVE_KEY);
    if (!raw) {
      return createInitialState();
    }
    return parseSavedState(JSON.parse(raw));
  } catch {
    return createInitialState();
  }
}

export function saveState(state: GameState, storage?: StorageLike): void {
  const target =
    storage ??
    (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) {
    return;
  }

  try {
    target.setItem(EGG_TOWER_SAVE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be full or blocked (private mode); gameplay continues.
  }
}

export function clearSavedState(storage?: StorageLike): void {
  const target =
    storage ??
    (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) {
    return;
  }

  try {
    target.removeItem(EGG_TOWER_SAVE_KEY);
  } catch {
    // Ignore blocked storage.
  }
}
