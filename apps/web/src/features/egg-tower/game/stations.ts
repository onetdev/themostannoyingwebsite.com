import {
  COOP_UPGRADE_MAX_LEVEL,
  DAIRY_MAX_LEVEL,
  DATA_CENTER_MAX_LEVEL,
  getDerivedStats,
  getHenCapacity,
  getPurchaseBankRampMultiplier,
  getUpgradeMaxLevel,
  PURCHASE_DWELL_SECONDS,
  PURCHASE_MAX_COMPLETE_SECONDS,
  SILO_MAX_LEVEL,
} from './config';
import type { AutomationId, UpgradeId } from './config/progression';
import { roundCurrency } from './economy';
import {
  getStationAt,
  type PurchaseStation,
  parseCoopStationIndex,
} from './station-registry';
import type { GameState, SimulationEvent } from './types';

export * from './station-registry';

function addToBank(
  state: GameState,
  station: PurchaseStation,
  amount: number,
): void {
  if (station.kind === 'barn-plot') {
    state.buildings.barnBank = roundCurrency(state.buildings.barnBank + amount);
    return;
  }
  if (station.kind === 'silo') {
    state.buildings.silo.bank = roundCurrency(
      state.buildings.silo.bank + amount,
    );
    return;
  }
  if (station.kind === 'bakery') {
    state.buildings.bakeryBank = roundCurrency(
      state.buildings.bakeryBank + amount,
    );
    return;
  }
  if (station.kind === 'dairy') {
    state.buildings.dairy.bank = roundCurrency(
      state.buildings.dairy.bank + amount,
    );
    return;
  }
  if (station.kind === 'plot') {
    const index = Number(station.id.replace('plot-', ''));
    const coop = state.coops[index];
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
  if (station.kind === 'barn-plot') {
    state.buildings.barnBank = 0;
    return;
  }
  if (station.kind === 'silo') {
    state.buildings.silo.bank = 0;
    return;
  }
  if (station.kind === 'bakery') {
    state.buildings.bakeryBank = 0;
    return;
  }
  if (station.kind === 'dairy') {
    state.buildings.dairy.bank = 0;
    return;
  }
  if (station.kind === 'plot') {
    const index = Number(station.id.replace('plot-', ''));
    const coop = state.coops[index];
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

function completeStation(state: GameState, station: PurchaseStation): void {
  if (completeCoopStation(state, station)) {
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
  const id = station.id.replace('automation-', '') as AutomationId;
  state.automation[id] = true;
  resetStationBank(state, station);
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
