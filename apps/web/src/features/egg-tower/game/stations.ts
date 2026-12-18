import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
  COOP_PLOT_HALF_DEPTH,
  COOP_PLOT_HALF_WIDTH,
  EGG_TOWER_MAX_UPGRADE_LEVEL,
  getAutomationRequirementProgress,
  getCoopPlotCost,
  getDerivedStats,
  getUpgradeCost,
  HEN_COST,
  UPGRADE_ORDER,
  type UpgradeId,
} from './config';
import { roundCurrency } from './economy';
import type { GameState, Vec2 } from './types';

export type PurchaseStationKind = 'upgrade' | 'plot' | 'hen' | 'automation';

export interface PurchaseStation {
  id: string;
  kind: PurchaseStationKind;
  x: number;
  z: number;
  radius: number;
  cost: number;
  bank: number;
  locked: boolean;
  /** Footprint for plot outlines (full width/depth); pads are round. */
  width?: number;
  depth?: number;
}

export const PURCHASE_PAD_POSITIONS: Record<string, Vec2> = {
  'upgrade-coop': { x: 0.4, z: -4.9 },
  'upgrade-worker': { x: -2.8, z: -1.6 },
  'upgrade-market': { x: -0.6, z: 4.7 },
  'upgrade-kitchen': { x: -5.4, z: -4.8 },
  'upgrade-queue': { x: -10.0, z: 1.8 },
  hen: { x: 1.2, z: -2.1 },
  'automation-autoCollector': { x: 6.2, z: -2.2 },
  'automation-autoCook': { x: -5.2, z: 0.8 },
  'automation-marketRunner': { x: -2.0, z: 1.8 },
};

export const PURCHASE_PAD_RADIUS = 0.85;
export const HEN_STATION_ID = 'hen';

export function upgradeStationId(id: UpgradeId): string {
  return `upgrade-${id}`;
}

export function plotStationId(coopIndex: number): string {
  return `plot-${coopIndex}`;
}

export function automationStationId(id: AutomationId): string {
  return `automation-${id}`;
}

export function getStationBank(
  state: GameState,
  station: PurchaseStation,
): number {
  if (station.kind === 'plot') {
    const index = Number(station.id.replace('plot-', ''));
    return state.coops[index]?.bank ?? 0;
  }
  return state.purchaseBanks[station.id] ?? 0;
}

export function hasUnlockedHenSpace(state: GameState): boolean {
  const derived = getDerivedStats(state.upgrades);
  return state.coops.some(
    (coop) => coop.unlocked && coop.hens < derived.henCapacity,
  );
}

function getUpgradeStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  for (const id of UPGRADE_ORDER) {
    const stationId = upgradeStationId(id);
    const position = PURCHASE_PAD_POSITIONS[stationId];
    const level = state.upgrades[id];
    if (!position || level >= EGG_TOWER_MAX_UPGRADE_LEVEL) {
      continue;
    }
    stations.push({
      id: stationId,
      kind: 'upgrade',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: getUpgradeCost(id, level),
      bank: state.purchaseBanks[stationId] ?? 0,
      locked: false,
    });
  }
  return stations;
}

function getPlotStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  state.coops.forEach((coop, index) => {
    const cost = getCoopPlotCost(index);
    if (coop.unlocked || cost === null) {
      return;
    }
    stations.push({
      id: plotStationId(index),
      kind: 'plot',
      x: coop.x,
      z: coop.z,
      radius: Math.min(COOP_PLOT_HALF_WIDTH, COOP_PLOT_HALF_DEPTH),
      cost,
      bank: coop.bank,
      locked: false,
      width: COOP_PLOT_HALF_WIDTH * 2,
      depth: COOP_PLOT_HALF_DEPTH * 2,
    });
  });
  return stations;
}

function getHenStation(state: GameState): PurchaseStation[] {
  if (!hasUnlockedHenSpace(state)) {
    return [];
  }
  const position = PURCHASE_PAD_POSITIONS[HEN_STATION_ID] ?? { x: 0, z: -3.6 };
  return [
    {
      id: HEN_STATION_ID,
      kind: 'hen',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: HEN_COST,
      bank: state.purchaseBanks[HEN_STATION_ID] ?? 0,
      locked: false,
    },
  ];
}

function getAutomationStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  for (const id of AUTOMATION_ORDER) {
    if (state.automation[id]) {
      continue;
    }
    const stationId = automationStationId(id);
    const position = PURCHASE_PAD_POSITIONS[stationId];
    if (!position) {
      continue;
    }
    const definition = AUTOMATION_DEFINITIONS[id];
    stations.push({
      id: stationId,
      kind: 'automation',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: definition.cost,
      bank: state.purchaseBanks[stationId] ?? 0,
      locked: !getAutomationRequirementProgress(state.stats, id).met,
    });
  }
  return stations;
}

export function getPurchaseStations(state: GameState): PurchaseStation[] {
  return [
    ...getUpgradeStations(state),
    ...getPlotStations(state),
    ...getHenStation(state),
    ...getAutomationStations(state),
  ];
}

export function isPointInStation(
  point: Vec2,
  station: PurchaseStation,
): boolean {
  if (station.width && station.depth) {
    return (
      Math.abs(point.x - station.x) <= station.width / 2 &&
      Math.abs(point.z - station.z) <= station.depth / 2
    );
  }
  return Math.hypot(point.x - station.x, point.z - station.z) <= station.radius;
}

export function getStationAt(
  state: GameState,
  point: Vec2,
): PurchaseStation | null {
  const stations = getPurchaseStations(state);
  let closest: PurchaseStation | null = null;
  let closestDistance = Number.POSITIVE_INFINITY;
  for (const station of stations) {
    if (station.locked || !isPointInStation(point, station)) {
      continue;
    }
    const distance = Math.hypot(point.x - station.x, point.z - station.z);
    if (distance < closestDistance) {
      closest = station;
      closestDistance = distance;
    }
  }
  return closest;
}

function addToBank(
  state: GameState,
  station: PurchaseStation,
  amount: number,
): void {
  if (station.kind === 'plot') {
    const index = Number(station.id.replace('plot-', ''));
    const coop = state.coops[index];
    if (coop) {
      coop.bank = roundCurrency(coop.bank + amount);
    }
    return;
  }
  state.purchaseBanks[station.id] = roundCurrency(
    (state.purchaseBanks[station.id] ?? 0) + amount,
  );
}

function resetStationBank(state: GameState, station: PurchaseStation): void {
  if (station.kind === 'plot') {
    const index = Number(station.id.replace('plot-', ''));
    const coop = state.coops[index];
    if (coop) {
      coop.bank = 0;
    }
    return;
  }
  delete state.purchaseBanks[station.id];
}

function completeStation(state: GameState, station: PurchaseStation): void {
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
      EGG_TOWER_MAX_UPGRADE_LEVEL,
      state.upgrades[id] + 1,
    );
    state.stats.upgradesBought += 1;
    resetStationBank(state, station);
    return;
  }
  if (station.kind === 'hen') {
    const derived = getDerivedStats(state.upgrades);
    const coop = state.coops.find(
      (entry) => entry.unlocked && entry.hens < derived.henCapacity,
    );
    if (coop) {
      coop.hens += 1;
    }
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
export function updatePurchaseBanks(state: GameState, dt: number): void {
  const station = getStationAt(state, {
    x: state.worker.x,
    z: state.worker.z,
  });
  if (!station) {
    return;
  }
  const remaining = roundCurrency(station.cost - station.bank);
  if (remaining <= 0) {
    completeStation(state, station);
    return;
  }
  if (state.coins <= 0 || state.gameOver) {
    return;
  }
  const derived = getDerivedStats(state.upgrades);
  const amount = roundCurrency(
    Math.min(remaining, state.coins, derived.purchaseBankRate * dt),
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
    completeStation(state, updated);
  }
}
