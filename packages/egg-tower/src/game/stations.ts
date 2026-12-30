import { buildingsConfig, clockConfig, economyConfig } from '#/config';
import { getDerivedStats, getHenCapacity } from '#/game/derived-stats';
import { FARM_LAYOUT } from '#/game/layout/positions';
import type { AutomationId, UpgradeId } from '#/game/progression';
import { getUpgradeMaxLevel } from '#/game/progression';
import {
  addExpense,
  getPurchaseBankRampMultiplier,
  roundCurrency,
} from './economy';
import {
  getPurchaseStations,
  getStationAt,
  type PurchaseStation,
  type PurchaseStationKind,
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
  if (stationId === 'cattle-area') {
    return {
      read: () => state.buildings.dairy.bank,
      write: (value) => {
        state.buildings.dairy.bank = value ?? 0;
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

/** Finds the currently offered purchase station with the given id. */
export function getStationById(
  state: GameState,
  stationId: string,
): PurchaseStation | undefined {
  return getPurchaseStations(state).find((station) => station.id === stationId);
}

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

function completeCoopStation(
  state: GameState,
  station: PurchaseStation,
): boolean {
  if (station.kind === 'coop-hen') {
    const coop = state.coops[parseCoopStationIndex(station.id)];
    if (coop?.unlocked && coop.hens < getHenCapacity(state.upgrades.coop)) {
      coop.hens += 1;
    }
    state.stats.upgradesBought += 1;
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
      ? Math.min(buildingsConfig.silo.maxLevel, state.buildings.silo.level + 1)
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
  if (station.kind === 'cattle-area') {
    const wasBuilt = state.buildings.dairy.built;
    state.buildings.dairy.built = true;
    if (!wasBuilt) {
      // The cattle area plot includes its first cow.
      state.buildings.dairy.cows = Math.max(1, state.buildings.dairy.cows);
    }
    state.buildings.dairy.bank = 0;
    state.stats.upgradesBought += 1;
    return true;
  }
  return completeOneTimeBuilding(state, station);
}

type OneTimeBuildingFlag =
  | 'coldCellar'
  | 'wellBuilt'
  | 'dogHouseBuilt'
  | 'dogBought'
  | 'pierBuilt'
  | 'pondDuck'
  | 'pondFish';

const ONE_TIME_BUILDING_BY_KIND: Partial<
  Record<PurchaseStationKind, OneTimeBuildingFlag>
> = {
  'cold-cellar': 'coldCellar',
  well: 'wellBuilt',
  'dog-house': 'dogHouseBuilt',
  dog: 'dogBought',
  pier: 'pierBuilt',
  duck: 'pondDuck',
  fish: 'pondFish',
};

/** One-time structures that only flip a `buildings` flag. */
function completeOneTimeBuilding(
  state: GameState,
  station: PurchaseStation,
): boolean {
  const flag = ONE_TIME_BUILDING_BY_KIND[station.kind];
  if (!flag) {
    return false;
  }
  state.buildings[flag] = true;
  state.stats.upgradesBought += 1;
  resetStationBank(state, station);
  return true;
}

/** One-time storage-tier purchases (eggs, bread, milk). */
function completeStorageStation(
  state: GameState,
  station: PurchaseStation,
): boolean {
  if (station.kind === 'egg-storage') {
    if (station.id.endsWith('-2')) {
      state.buildings.eggStorage2 = true;
    } else {
      state.buildings.eggStorage1 = true;
    }
  } else if (station.kind === 'bread-storage') {
    if (station.id.endsWith('-2')) {
      state.buildings.breadStorage2 = true;
    } else {
      state.buildings.breadStorage1 = true;
    }
  } else if (station.kind === 'milk-storage') {
    if (station.id.endsWith('-2')) {
      state.buildings.milkStorage2 = true;
    } else {
      state.buildings.milkStorage1 = true;
    }
  } else {
    return false;
  }
  state.stats.upgradesBought += 1;
  resetStationBank(state, station);
  return true;
}

function completeCampusStation(
  state: GameState,
  station: PurchaseStation,
): boolean {
  if (station.kind === 'marketing') {
    state.marketingRemaining = economyConfig.marketing.durationSeconds;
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
    if (dairy.built && dairy.cows < buildingsConfig.dairy.maxCows) {
      dairy.cows += 1;
      state.stats.upgradesBought += 1;
    }
    resetStationBank(state, station);
    return true;
  }
  if (station.kind === 'request-truck') {
    state.requestTruckCooldown = clockConfig.dayLengthSeconds / 2;
    if (state.truck.phase === 'away') {
      state.truck.nextArrivalTimer = 0;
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
  if (completeStorageStation(state, station)) {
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
  if (station.kind === 'data-center' || station.kind === 'data-center-block') {
    state.dataCenterLevel = Math.min(
      economyConfig.dataCenter.maxLevel,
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
  const derived = getDerivedStats(state.upgrades);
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
 * Clones the mutable slices `completeStation` touches so a panel purchase can
 * reuse the same completion rules as the world pads without mutating the live
 * state.
 */
function cloneForPurchase(state: GameState): GameState {
  return {
    ...state,
    buildings: {
      ...state.buildings,
      silo: { ...state.buildings.silo },
      dairy: { ...state.buildings.dairy },
    },
    coops: state.coops.map((coop) => ({ ...coop })),
    stats: { ...state.stats },
    upgrades: { ...state.upgrades },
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
