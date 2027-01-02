import {
  clampInt,
  isRecord,
  readCoordinate,
  readNonNegative,
} from '@maw/utils/sanitize';
import { economyConfig, persistenceConfig } from '#/config';
import {
  getCoopEggCapacityForPurchases,
  getHenCapacity,
} from '#/game/derived-stats';
import { roundCurrency } from '#/game/economy';
import { LOAN_OFFER_ORDER, LOAN_OFFERS } from '#/game/loans';
import type { PurchaseLevels } from '#/game/purchases/registry';
import {
  createStatHistory,
  decodeStatHistory,
  normalizeStatHistoryTotals,
  type StatHistoryTotals,
  type StatSnapshot,
} from '#/game/stats-history';
import type {
  AccountingState,
  CoopState,
  ExplosionState,
  GameState,
  LoanOfferId,
  LoanState,
} from '#/game/types';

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

export function readLoans(rawLoans: unknown): LoanState[] {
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

export function readExplosions(raw: unknown): ExplosionState[] {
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

export function readAccounting(raw: unknown): AccountingState {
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

export function readStats(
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
    cowsLost: readNonNegative(raw.cowsLost),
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

export function readStatsHistory(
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
    raw.from % persistenceConfig.statHistorySampleSeconds !== 0 ||
    !Array.isArray(raw.steps) ||
    raw.steps.length >
      persistenceConfig.statHistoryWindowSeconds /
        persistenceConfig.statHistorySampleSeconds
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
    Math.floor(elapsed / persistenceConfig.statHistorySampleSeconds) *
    persistenceConfig.statHistorySampleSeconds;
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

export function readCoops(
  raw: unknown,
  fallback: CoopState[],
  purchases: PurchaseLevels,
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
  const eggCapacity = getCoopEggCapacityForPurchases(purchases);
  const henCapacity = getHenCapacity(purchases['chicken-area']);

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
      rotTimer: Math.min(
        readNonNegative(saved.rotTimer),
        economyConfig.rot.eggSeconds,
      ),
      layTimer: readNonNegative(saved.layTimer),
      bank: roundCurrency(readNonNegative(saved.bank)),
    };
  });
}
