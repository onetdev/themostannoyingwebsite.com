import {
  COOP_UPGRADE_MAX_LEVEL,
  DAIRY_MAX_LEVEL,
  DATA_CENTER_MAX_LEVEL,
  FARM_LAYOUT,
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
  getStationAt,
  type PurchaseStation,
  parseCoopStationIndex,
  parseLampStationIndex,
} from './station-registry';
import type { GameState, SimulationEvent } from './types';

export * from './station-registry';

interface BankSlot {
  read(): number;
  write(value: number | null): void;
}

function resolveBankSlot(state: GameState, stationId: string): BankSlot {
  if (stationId === 'chicken-area') {
    return {
      read: () => state.buildings.chickenBank,
      write: (value) => {
        state.buildings.chickenBank = value ?? 0;
      },
    };
  }
  if (stationId === 'barn-plot') {
    return {
      read: () => state.buildings.barnBank,
      write: (value) => {
        state.buildings.barnBank = value ?? 0;
      },
    };
  }
  if (stationId === 'silo') {
    return {
      read: () => state.buildings.silo.bank,
      write: (value) => {
        state.buildings.silo.bank = value ?? 0;
      },
    };
  }
  if (stationId === 'bakery') {
    return {
      read: () => state.buildings.bakeryBank,
      write: (value) => {
        state.buildings.bakeryBank = value ?? 0;
      },
    };
  }
  if (stationId === 'dairy') {
    return {
      read: () => state.buildings.dairy.bank,
      write: (value) => {
        state.buildings.dairy.bank = value ?? 0;
      },
    };
  }
  if (stationId.endsWith('-quota') || stationId.endsWith('-storage')) {
    const index = parseCoopStationIndex(stationId);
    const field = stationId.endsWith('-quota') ? 'quotaBank' : 'storageBank';
    return {
      read: () => state.coops[index]?.[field] ?? 0,
      write: (value) => {
        const coop = state.coops[index];
        if (coop) {
          coop[field] = value ?? 0;
        }
      },
    };
  }
  return {
    read: () => state.purchaseBanks[stationId] ?? 0,
    write: (value) => {
      if (value === null) {
        delete state.purchaseBanks[stationId];
      } else {
        state.purchaseBanks[stationId] = value;
      }
    },
  };
}

export function getStationBank(state: GameState, stationId: string): number {
  return resolveBankSlot(state, stationId).read();
}

function addToBank(
  state: GameState,
  station: PurchaseStation,
  amount: number,
): void {
  const slot = resolveBankSlot(state, station.id);
  slot.write(roundCurrency(slot.read() + amount));
}

function resetStationBank(state: GameState, station: PurchaseStation): void {
  resetBankById(state, station.id);
}

function resetBankById(state: GameState, stationId: string): void {
  resolveBankSlot(state, stationId).write(null);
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
  if (station.kind === 'chicken-area') {
    state.buildings.chickenArea = true;
    state.buildings.chickenBank = 0;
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
    state.stats.upgradesBought += 1;
    return true;
  }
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
