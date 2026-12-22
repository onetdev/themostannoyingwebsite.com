import {
  COOP_UPGRADE_MAX_LEVEL,
  DAIRY_MAX_LEVEL,
  DATA_CENTER_MAX_LEVEL,
  getDerivedStats,
  getHenCapacity,
  getPurchaseBankRampMultiplier,
  getUpgradeMaxLevel,
  MARKETING_DURATION,
  MAX_COWS,
  PURCHASE_DWELL_SECONDS,
  PURCHASE_MAX_COMPLETE_SECONDS,
  SILO_MAX_LEVEL,
} from './config';
import type { AutomationId, UpgradeId } from './config/progression';
import { roundCurrency } from './economy';
import {
  getPurchaseStations,
  getStationAt,
  type PurchaseStation,
  parseCoopStationIndex,
  parseLampStationIndex,
} from './station-registry';
import type { GameState, SimulationEvent } from './types';

export * from './station-registry';

function getCoopIndexForBank(stationId: string): number {
  const coopMatch = /^coop-(\d+)-(?:hen|quota|storage)$/.exec(stationId);
  if (coopMatch) {
    return Number(coopMatch[1]);
  }
  if (stationId.startsWith('plot-')) {
    return Number(stationId.replace('plot-', ''));
  }
  return -1;
}

export function getStationBank(state: GameState, stationId: string): number {
  if (stationId === 'barn-plot') {
    return state.buildings.barnBank;
  }
  if (stationId === 'silo') {
    return state.buildings.silo.bank;
  }
  if (stationId === 'bakery') {
    return state.buildings.bakeryBank;
  }
  if (stationId === 'dairy') {
    return state.buildings.dairy.bank;
  }
  if (stationId.startsWith('plot-')) {
    const coop = state.coops[getCoopIndexForBank(stationId)];
    return coop?.bank ?? 0;
  }
  if (stationId.endsWith('-quota')) {
    const coop = state.coops[getCoopIndexForBank(stationId)];
    return coop?.quotaBank ?? 0;
  }
  if (stationId.endsWith('-storage')) {
    const coop = state.coops[getCoopIndexForBank(stationId)];
    return coop?.storageBank ?? 0;
  }
  return state.purchaseBanks[stationId] ?? 0;
}

function addToBank(
  state: GameState,
  station: PurchaseStation,
  amount: number,
): void {
  if (station.id === 'barn-plot') {
    state.buildings.barnBank = roundCurrency(state.buildings.barnBank + amount);
    return;
  }
  if (station.id === 'silo') {
    state.buildings.silo.bank = roundCurrency(
      state.buildings.silo.bank + amount,
    );
    return;
  }
  if (station.id === 'bakery') {
    state.buildings.bakeryBank = roundCurrency(
      state.buildings.bakeryBank + amount,
    );
    return;
  }
  if (station.id === 'dairy') {
    state.buildings.dairy.bank = roundCurrency(
      state.buildings.dairy.bank + amount,
    );
    return;
  }
  if (station.id.startsWith('plot-')) {
    const coop = state.coops[getCoopIndexForBank(station.id)];
    if (coop) {
      coop.bank = roundCurrency(coop.bank + amount);
    }
    return;
  }
  if (station.kind === 'coop-quota') {
    const index = parseCoopStationIndex(station.id);
    const coop = state.coops[index];
    if (coop) {
      coop.quotaBank = roundCurrency(coop.quotaBank + amount);
    }
    return;
  }
  if (station.kind === 'coop-storage') {
    const index = parseCoopStationIndex(station.id);
    const coop = state.coops[index];
    if (coop) {
      coop.storageBank = roundCurrency(coop.storageBank + amount);
    }
    return;
  }
  state.purchaseBanks[station.id] = roundCurrency(
    (state.purchaseBanks[station.id] ?? 0) + amount,
  );
}

function resetStationBank(state: GameState, station: PurchaseStation): void {
  if (station.id === 'barn-plot') {
    state.buildings.barnBank = 0;
    return;
  }
  if (station.id === 'silo') {
    state.buildings.silo.bank = 0;
    return;
  }
  if (station.id === 'bakery') {
    state.buildings.bakeryBank = 0;
    return;
  }
  if (station.id === 'dairy') {
    state.buildings.dairy.bank = 0;
    return;
  }
  if (station.id.startsWith('plot-')) {
    const coop = state.coops[getCoopIndexForBank(station.id)];
    if (coop) {
      coop.bank = 0;
    }
    return;
  }
  if (station.kind === 'coop-quota') {
    const index = parseCoopStationIndex(station.id);
    const coop = state.coops[index];
    if (coop) {
      coop.quotaBank = 0;
    }
    return;
  }
  if (station.kind === 'coop-storage') {
    const index = parseCoopStationIndex(station.id);
    const coop = state.coops[index];
    if (coop) {
      coop.storageBank = 0;
    }
    return;
  }
  delete state.purchaseBanks[station.id];
}

function resetBankById(state: GameState, stationId: string): void {
  if (stationId === 'barn-plot') {
    state.buildings.barnBank = 0;
    return;
  }
  if (stationId === 'silo') {
    state.buildings.silo.bank = 0;
    return;
  }
  if (stationId === 'bakery') {
    state.buildings.bakeryBank = 0;
    return;
  }
  if (stationId === 'dairy') {
    state.buildings.dairy.bank = 0;
    return;
  }
  if (stationId.startsWith('plot-')) {
    const coop = state.coops[getCoopIndexForBank(stationId)];
    if (coop) {
      coop.bank = 0;
    }
    return;
  }
  if (stationId.endsWith('-quota')) {
    const coop = state.coops[getCoopIndexForBank(stationId)];
    if (coop) {
      coop.quotaBank = 0;
    }
    return;
  }
  if (stationId.endsWith('-storage')) {
    const coop = state.coops[getCoopIndexForBank(stationId)];
    if (coop) {
      coop.storageBank = 0;
    }
    return;
  }
  delete state.purchaseBanks[stationId];
}

function bumpCoopLevel(
  state: GameState,
  station: PurchaseStation,
  field: 'quotaLevel' | 'storageLevel',
): void {
  const coop = state.coops[parseCoopStationIndex(station.id)];
  if (!coop) {
    return;
  }
  coop[field] = Math.min(COOP_UPGRADE_MAX_LEVEL, coop[field] + 1);
  state.stats.upgradesBought += 1;
}

function completeCoopStation(
  state: GameState,
  station: PurchaseStation,
): boolean {
  if (station.kind === 'coop-hen') {
    const coop = state.coops[parseCoopStationIndex(station.id)];
    if (coop?.unlocked && coop.hens < getHenCapacity(coop.quotaLevel)) {
      coop.hens += 1;
    }
    resetStationBank(state, station);
    return true;
  }
  if (station.kind === 'coop-quota') {
    bumpCoopLevel(state, station, 'quotaLevel');
    resetStationBank(state, station);
    return true;
  }
  if (station.kind === 'coop-storage') {
    bumpCoopLevel(state, station, 'storageLevel');
    resetStationBank(state, station);
    return true;
  }
  return false;
}

function completeBuildingStation(
  state: GameState,
  station: PurchaseStation,
): boolean {
  if (station.kind === 'barn-plot') {
    state.buildings.barnBuilt = true;
    state.buildings.barnBank = 0;
    state.stats.upgradesBought += 1;
    return true;
  }
  if (station.kind === 'scythe') {
    state.buildings.scythe = true;
    state.stats.upgradesBought += 1;
    resetStationBank(state, station);
    return true;
  }
  if (station.kind === 'silo') {
    const wasBuilt = state.buildings.silo.built;
    state.buildings.silo.built = true;
    state.buildings.silo.level = wasBuilt
      ? Math.min(SILO_MAX_LEVEL, state.buildings.silo.level + 1)
      : 1;
    state.buildings.silo.bank = 0;
    state.stats.upgradesBought += 1;
    return true;
  }
  if (station.kind === 'bakery') {
    state.buildings.bakery = true;
    state.buildings.bakeryBank = 0;
    state.stats.upgradesBought += 1;
    return true;
  }
  if (station.kind === 'dairy') {
    const wasBuilt = state.buildings.dairy.built;
    state.buildings.dairy.built = true;
    state.buildings.dairy.level = wasBuilt
      ? Math.min(DAIRY_MAX_LEVEL, state.buildings.dairy.level + 1)
      : 1;
    state.buildings.dairy.bank = 0;
    state.stats.upgradesBought += 1;
    return true;
  }
  return false;
}

function completeCampusStation(
  state: GameState,
  station: PurchaseStation,
): boolean {
  if (station.kind === 'marketing') {
    state.marketingRemaining = MARKETING_DURATION;
    state.stats.upgradesBought += 1;
    resetStationBank(state, station);
    return true;
  }
  if (station.kind === 'lamp') {
    const index = parseLampStationIndex(station.id);
    if (index !== null) {
      state.lamps[index] = true;
      state.stats.upgradesBought += 1;
    }
    resetStationBank(state, station);
    return true;
  }
  if (station.kind === 'cow') {
    const dairy = state.buildings.dairy;
    if (dairy.built && dairy.cows < MAX_COWS) {
      dairy.cows += 1;
    }
    resetStationBank(state, station);
    return true;
  }
  return false;
}

function completeStation(state: GameState, station: PurchaseStation): void {
  if (completeCoopStation(state, station)) {
    return;
  }
  if (completeCampusStation(state, station)) {
    return;
  }
  if (completeBuildingStation(state, station)) {
    return;
  }
  if (station.kind === 'plot') {
    const index = Number(station.id.replace('plot-', ''));
    const coop = state.coops[index];
    if (coop) {
      coop.unlocked = true;
      coop.hens = coop.hens > 0 ? coop.hens : 1;
      coop.bank = 0;
      state.stats.upgradesBought += 1;
    }
    return;
  }
  if (station.kind === 'upgrade') {
    const id = station.id.replace('upgrade-', '') as UpgradeId;
    state.upgrades[id] = Math.min(
      getUpgradeMaxLevel(id),
      state.upgrades[id] + 1,
    );
    state.stats.upgradesBought += 1;
    resetStationBank(state, station);
    return;
  }
  if (station.kind === 'data-center') {
    state.dataCenterLevel = Math.min(
      DATA_CENTER_MAX_LEVEL,
      state.dataCenterLevel + 1,
    );
    state.stats.upgradesBought += 1;
    resetStationBank(state, station);
    return;
  }
  if (station.kind === 'automation') {
    const id = station.id.replace('automation-', '') as AutomationId;
    state.automation[id] = true;
    resetStationBank(state, station);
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
  if (elapsed < PURCHASE_DWELL_SECONDS) {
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
  const derived = getDerivedStats(state.upgrades);
  const activeSeconds = Math.max(0, elapsed - PURCHASE_DWELL_SECONDS);
  const ramp = getPurchaseBankRampMultiplier(activeSeconds);
  const baseRate = derived.purchaseBankRate * ramp;
  const topUpWindow = Math.max(0.05, PURCHASE_MAX_COMPLETE_SECONDS - elapsed);
  // If the wallet can cover the rest of the purchase, make sure the top-up
  // finishes within the 3-second cap even for expensive stations.
  const fundedRate =
    state.coins >= remaining ? (remaining / topUpWindow) * 1.1 : 0;
  const amount = roundCurrency(
    Math.min(remaining, state.coins, Math.max(baseRate, fundedRate) * dt),
  );
  if (amount <= 0) {
    return;
  }
  state.coins = roundCurrency(state.coins - amount);
  addToBank(state, station, amount);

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
  });
}

/**
 * Refunds the banked cash of a partially funded pad back into the wallet and
 * resets that pad's bank. Accepts any station id, even a pad whose purchase is
 * no longer offered (e.g. an expired marketing campaign or a maxed lamp), and
 * clears the worker dwell timer when it pointed at the refunded pad.
 *
 * Returns the next state (unchanged when nothing was banked) and the refund.
 */
export function refundPurchasePad(
  state: GameState,
  stationId: string,
): { state: GameState; refunded: number } {
  const banked = roundCurrency(getStationBank(state, stationId));
  if (banked <= 0) {
    return { state, refunded: 0 };
  }
  const next: GameState = {
    ...state,
    coins: roundCurrency(state.coins + banked),
    purchaseBanks: { ...state.purchaseBanks },
    buildings: {
      ...state.buildings,
      silo: { ...state.buildings.silo },
      dairy: { ...state.buildings.dairy },
    },
    coops: state.coops.map((coop) => ({ ...coop })),
    purchaseDwell:
      state.purchaseDwell?.stationId === stationId ? null : state.purchaseDwell,
  };
  resetBankById(next, stationId);
  return { state: next, refunded: banked };
}

export function getBankedStationIds(state: GameState): string[] {
  const ids = new Set<string>();
  for (const [id, amount] of Object.entries(state.purchaseBanks)) {
    if (amount > 0) {
      ids.add(id);
    }
  }
  if (state.buildings.barnBank > 0) ids.add('barn-plot');
  if (state.buildings.silo.bank > 0) ids.add('silo');
  if (state.buildings.bakeryBank > 0) ids.add('bakery');
  if (state.buildings.dairy.bank > 0) ids.add('dairy');
  state.coops.forEach((coop, index) => {
    if (coop.bank > 0) ids.add(`plot-${index}`);
    if (coop.quotaBank > 0) ids.add(`coop-${index}-quota`);
    if (coop.storageBank > 0) ids.add(`coop-${index}-storage`);
  });
  return [...ids];
}

export interface BankedStationRefund {
  id: string;
  bank: number;
}

export function getBankedStations(state: GameState): BankedStationRefund[] {
  const ids = getBankedStationIds(state);
  const active = new Map(
    getPurchaseStations(state).map((station) => [station.id, station]),
  );
  return ids.map((id) => {
    const station = active.get(id);
    return {
      id,
      bank: roundCurrency(station?.bank ?? getStationBank(state, id)),
    };
  });
}
