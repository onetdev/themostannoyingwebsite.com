import { buildingsConfig, clockConfig, economyConfig } from '#/config';
import { getDerivedStats, getHenCapacity } from '#/game/derived-stats';
import { FARM_LAYOUT } from '#/game/layout/positions';
import type { AutomationId } from '#/game/progression';
import { getPurchaseMaxLevel, type PurchaseId } from '#/game/purchases';
import {
  addExpense,
  getPurchaseBankRampMultiplier,
  roundCurrency,
} from './economy';
import {
  getPurchaseStations,
  getStationAt,
  type PurchaseStation,
} from './stations/index';
import type { GameState, SimulationEvent } from './types';

/** Remaining wallet cost after subtracting any money banked on the pad. */
export function getStationRemainingCost(
  station: Pick<PurchaseStation, 'cost' | 'bank'>,
): number {
  return Math.max(0, station.cost - station.bank);
}

/** True when the wallet covers a station's remaining cost (small epsilon for rounding). */
export function isStationAffordable(
  state: Pick<GameState, 'coins'>,
  station: Pick<PurchaseStation, 'cost' | 'bank'>,
): boolean {
  const remaining = getStationRemainingCost(station);
  return remaining <= 0 || state.coins + 0.005 >= remaining;
}

export function getStationById(
  state: GameState,
  stationId: string,
): PurchaseStation | undefined {
  return getPurchaseStations(state).find((station) => station.id === stationId);
}

/** Bank key of the track a station sells, or the station id for actions. */
export function stationBankKey(station: PurchaseStation): string {
  return station.purchaseId ?? station.id;
}

/**
 * Bank key for a station id or a purchase track id: pads store their money
 * under the track id (`trash`, `cold-cellar`), while actions keep the pad id.
 */
function resolveBankKey(state: GameState, stationId: string): string {
  const station = getPurchaseStations(state).find(
    (entry) => entry.id === stationId,
  );
  if (station) {
    return stationBankKey(station);
  }
  if (stationId in state.purchases) {
    return stationId;
  }
  return stationId;
}

export function getStationBank(state: GameState, stationId: string): number {
  return state.purchaseBanks[resolveBankKey(state, stationId)] ?? 0;
}

/**
 * Advances the next level of the purchase track sold by a station and applies
 * the one-time side effects that cannot be derived from the level itself.
 */
function completeStation(state: GameState, station: PurchaseStation): void {
  const purchaseId = station.purchaseId;
  if (!purchaseId) {
    completeAction(state, station);
    delete state.purchaseBanks[station.id];
    return;
  }
  applyPurchase(state, purchaseId);
  state.stats.upgradesBought += 1;
  delete state.purchaseBanks[purchaseId];
}

function applyPurchase(state: GameState, id: PurchaseId): void {
  const next = Math.min(getPurchaseMaxLevel(id), state.purchases[id] + 1);
  state.purchases[id] = next;
  if (id === 'chicken-area') {
    const coop = state.coops[0];
    if (coop) {
      coop.unlocked = true;
      coop.hens = Math.max(coop.hens, 2);
      coop.eggs = Math.max(coop.eggs, 1);
    }
    state.worker.x = FARM_LAYOUT.playerSpawn.x;
    state.worker.z = FARM_LAYOUT.playerSpawn.z;
    state.worker.path = [];
    state.worker.target = null;
    state.worker.isMoving = false;
  }
  if (id === 'cattle-area') {
    state.buildings.dairy.cows = Math.max(1, state.buildings.dairy.cows);
  }
}

/** Non-track pads: actions (cooldowns), lamps, initial hens and cows. */
function completeAction(state: GameState, station: PurchaseStation): void {
  if (station.kind === 'marketing') {
    state.marketingRemaining = economyConfig.marketing.durationSeconds;
    state.stats.upgradesBought += 1;
    return;
  }
  if (station.kind === 'lamp') {
    const index = Number(station.id.replace('lamp-', ''));
    if (Number.isInteger(index)) {
      state.lamps[index] = true;
      state.stats.upgradesBought += 1;
    }
    return;
  }
  if (station.kind === 'cow') {
    const dairy = state.buildings.dairy;
    if (
      state.purchases['cattle-area'] >= 1 &&
      dairy.cows < buildingsConfig.dairy.maxCows
    ) {
      dairy.cows += 1;
      state.stats.upgradesBought += 1;
    }
    return;
  }
  if (station.kind === 'request-truck') {
    state.requestTruckCooldown = clockConfig.dayLengthSeconds / 2;
    if (state.truck.phase === 'away') {
      state.truck.nextArrivalTimer = 0;
    }
    return;
  }
  if (station.kind === 'coop-hen') {
    const coop = state.coops[0];
    if (
      coop?.unlocked &&
      coop.hens < getHenCapacity(state.purchases['chicken-area'])
    ) {
      coop.hens += 1;
      state.stats.upgradesBought += 1;
    }
    return;
  }
  if (station.kind === 'automation') {
    const id = station.id.replace('automation-', '') as AutomationId;
    state.automation[id] = true;
    return;
  }
}

/**
 * Transfers wallet money into the bank of the station the worker is standing
 * on, and completes the purchase once the bank reaches the station cost.
 */
export function updatePurchaseBanks(
  state: GameState,
  dt: number,
  events: SimulationEvent[] = [],
): void {
  if (state.gameOver) {
    state.purchaseDwell = null;
    return;
  }
  const station = getStationAt(state, {
    x: state.worker.x,
    z: state.worker.z,
  });
  if (!station || state.worker.isMoving) {
    state.purchaseDwell = null;
    return;
  }

  const previous = state.purchaseDwell;
  const elapsed =
    previous?.stationId === station.id ? previous.elapsed + dt : dt;
  state.purchaseDwell = { stationId: station.id, elapsed };
  if (elapsed < economyConfig.purchaseBank.dwellSeconds) {
    return;
  }

  const remaining = roundCurrency(station.cost - station.bank);
  if (remaining <= 0) {
    completeStationWithEvent(state, station, events);
    return;
  }
  if (state.coins <= 0) {
    return;
  }
  const derived = getDerivedStats(state.purchases);
  const activeSeconds = Math.max(
    0,
    elapsed - economyConfig.purchaseBank.dwellSeconds,
  );
  const ramp = getPurchaseBankRampMultiplier(activeSeconds);
  const baseRate = derived.purchaseBankRate * ramp;
  const topUpWindow = Math.max(
    0.05,
    economyConfig.purchaseBank.maxCompleteSeconds - elapsed,
  );
  const fundedRate =
    state.coins >= remaining ? (remaining / topUpWindow) * 1.1 : 0;
  const amount = roundCurrency(
    Math.min(remaining, state.coins, Math.max(baseRate, fundedRate) * dt),
  );
  if (amount <= 0) {
    return;
  }
  state.coins = roundCurrency(state.coins - amount);
  const bankKey = stationBankKey(station);
  state.purchaseBanks[bankKey] = roundCurrency(
    (state.purchaseBanks[bankKey] ?? 0) + amount,
  );

  const updated: PurchaseStation = {
    ...station,
    bank: roundCurrency(station.bank + amount),
  };
  if (updated.bank >= updated.cost - 0.005) {
    completeStationWithEvent(state, updated, events);
  }
}

function completeStationWithEvent(
  state: GameState,
  station: PurchaseStation,
  events: SimulationEvent[],
): void {
  completeStation(state, station);
  events.push({
    type: 'purchase-complete',
    stationId: station.id,
    kind: station.kind,
    ...(station.purchaseId
      ? {
          purchaseId: station.purchaseId,
          level: state.purchases[station.purchaseId],
        }
      : {}),
  });
}

/** Shallow clone of the mutable slices a panel purchase touches. */
function cloneForPurchase(state: GameState): GameState {
  return {
    ...state,
    buildings: {
      ...state.buildings,
      silo: { ...state.buildings.silo },
      dairy: { ...state.buildings.dairy },
      trash: { ...state.buildings.trash },
    },
    coops: state.coops.map((coop) => ({ ...coop })),
    stats: { ...state.stats },
    purchases: { ...state.purchases },
    lamps: [...state.lamps],
    automation: { ...state.automation },
    purchaseBanks: { ...state.purchaseBanks },
    truck: { ...state.truck },
    accounting: { ...state.accounting },
    worker: {
      ...state.worker,
      target: state.worker.target ? { ...state.worker.target } : null,
      path: state.worker.path.map((point) => ({ ...point })),
    },
    purchaseDwell: null,
  };
}

/**
 * Buys a purchase station straight from a UI panel: pays the remaining cost
 * out of the wallet (any banked pad money counts toward it) and completes the
 * same purchase as dwelling on its pad. Locked, maxed, missing or unaffordable
 * stations return the state unchanged with `purchased: false`.
 */
export function purchaseStation(
  state: GameState,
  stationId: string,
): { state: GameState; purchased: boolean } {
  if (state.gameOver) {
    return { state, purchased: false };
  }
  const station = getStationById(state, stationId);
  if (!station || station.locked) {
    return { state, purchased: false };
  }
  const remaining = roundCurrency(getStationRemainingCost(station));
  if (!isStationAffordable(state, station)) {
    return { state, purchased: false };
  }
  const next = cloneForPurchase(state);
  next.coins = roundCurrency(next.coins - remaining);
  if (remaining > 0) {
    addExpense(next.accounting, remaining);
  }
  completeStation(next, { ...station, bank: station.cost });
  return { state: next, purchased: true };
}

/**
 * Refunds the banked cash of a partially funded pad back into the wallet and
 * resets that pad's bank. Accepts any station id, even a pad whose purchase is
 * no longer offered, and clears the worker dwell timer when it pointed at the
 * refunded pad.
 */
export function refundPurchasePad(
  state: GameState,
  stationId: string,
): { state: GameState; refunded: number } {
  const key = resolveBankKey(state, stationId);
  const banked = roundCurrency(getStationBank(state, stationId));
  if (banked <= 0) {
    return { state, refunded: 0 };
  }
  const next: GameState = {
    ...state,
    coins: roundCurrency(state.coins + banked),
    purchaseBanks: { ...state.purchaseBanks },
    purchaseDwell:
      state.purchaseDwell?.stationId === stationId ? null : state.purchaseDwell,
  };
  delete next.purchaseBanks[key];
  return { state: next, refunded: banked };
}
