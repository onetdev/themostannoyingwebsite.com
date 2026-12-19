import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
  COOP_PLOT_HALF_DEPTH,
  COOP_PLOT_HALF_WIDTH,
  COOP_UPGRADE_MAX_LEVEL,
  FARM_LAYOUT,
  getAutomationRequirementProgress,
  getCoopPlotCost,
  getCoopQuotaCost,
  getCoopStorageCost,
  getDerivedStats,
  getHenCapacity,
  getPurchaseBankRampMultiplier,
  getSkyscraperCost,
  getUpgradeCost,
  getUpgradeMaxLevel,
  HEN_COST,
  PURCHASE_DWELL_SECONDS,
  PURCHASE_MAX_COMPLETE_SECONDS,
  SKYSCRAPER_MAX_LEVEL,
  UPGRADE_ORDER,
  type UpgradeId,
} from './config';
import { hasActiveLoan, roundCurrency } from './economy';
import type { GameState, Vec2 } from './types';

export type PurchaseStationKind =
  | 'upgrade'
  | 'plot'
  | 'coop-hen'
  | 'coop-quota'
  | 'coop-storage'
  | 'automation'
  | 'skyscraper';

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
  'upgrade-worker': { x: -2.8, z: -1.6 },
  'upgrade-market': { x: -0.6, z: 4.7 },
  'upgrade-kitchen': { x: -5.4, z: -4.8 },
  'upgrade-queue': { x: -10.0, z: 1.8 },
  'automation-autoCollector': { x: 6.2, z: -2.2 },
  'automation-autoCook': { x: -4.0, z: -4.9 },
  'automation-marketRunner': { x: -2.0, z: 1.8 },
  'automation-autoTrash': { x: 0.6, z: -8.8 },
};

export const PURCHASE_PAD_RADIUS = 0.47;
export const COOP_PAD_RADIUS = 0.42;
export const COOP_PAD_OFFSET_X = 1.25;
export const COOP_PAD_OFFSET_Z = COOP_PLOT_HALF_DEPTH + 0.67;
export type CoopPadKind = 'hen' | 'quota' | 'storage';
export const COOP_PAD_OFFSETS_X: Record<CoopPadKind, number> = {
  hen: -COOP_PAD_OFFSET_X,
  quota: 0,
  storage: COOP_PAD_OFFSET_X,
};
export const SKYSCRAPER_PAD_RADIUS = 1.1;
export const SKYSCRAPER_NEXT_PAD_OFFSET_X = 3.4;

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

export function coopStationId(coopIndex: number, kind: CoopPadKind): string {
  return `coop-${coopIndex}-${kind}`;
}

export function getCoopPadPosition(
  coop: { x: number; z: number },
  kind: CoopPadKind,
): Vec2 {
  return {
    x: coop.x + COOP_PAD_OFFSETS_X[kind],
    z: coop.z + COOP_PAD_OFFSET_Z,
  };
}

function parseCoopStationIndex(stationId: string): number {
  const match = /^coop-(\d+)-(hen|quota|storage)$/.exec(stationId);
  return match ? Number(match[1]) : -1;
}

function getUpgradeStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  for (const id of UPGRADE_ORDER) {
    const stationId = upgradeStationId(id);
    const position = PURCHASE_PAD_POSITIONS[stationId];
    const level = state.upgrades[id];
    if (!position || level >= getUpgradeMaxLevel(id)) {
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

function getCoopStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  state.coops.forEach((coop, index) => {
    if (!coop.unlocked) {
      return;
    }
    const henPosition = getCoopPadPosition(coop, 'hen');
    if (coop.hens < getHenCapacity(coop.quotaLevel)) {
      const henId = coopStationId(index, 'hen');
      stations.push({
        id: henId,
        kind: 'coop-hen',
        x: henPosition.x,
        z: henPosition.z,
        radius: COOP_PAD_RADIUS,
        cost: HEN_COST,
        bank: state.purchaseBanks[henId] ?? 0,
        locked: false,
      });
    }
    if (coop.quotaLevel < COOP_UPGRADE_MAX_LEVEL) {
      const quotaPosition = getCoopPadPosition(coop, 'quota');
      stations.push({
        id: coopStationId(index, 'quota'),
        kind: 'coop-quota',
        x: quotaPosition.x,
        z: quotaPosition.z,
        radius: COOP_PAD_RADIUS,
        cost: getCoopQuotaCost(coop.quotaLevel),
        bank: coop.quotaBank,
        locked: false,
      });
    }
    if (coop.storageLevel < COOP_UPGRADE_MAX_LEVEL) {
      const storagePosition = getCoopPadPosition(coop, 'storage');
      stations.push({
        id: coopStationId(index, 'storage'),
        kind: 'coop-storage',
        x: storagePosition.x,
        z: storagePosition.z,
        radius: COOP_PAD_RADIUS,
        cost: getCoopStorageCost(coop.storageLevel),
        bank: coop.storageBank,
        locked: false,
      });
    }
  });
  return stations;
}

export function getSkyscraperPadPosition(level: number): Vec2 {
  const base = FARM_LAYOUT.skyscraper;
  return level > 0
    ? { x: base.x + SKYSCRAPER_NEXT_PAD_OFFSET_X, z: base.z }
    : { x: base.x, z: base.z };
}

function getSkyscraperStation(state: GameState): PurchaseStation[] {
  if (state.skyscraperLevel >= SKYSCRAPER_MAX_LEVEL) {
    return [];
  }
  const position = getSkyscraperPadPosition(state.skyscraperLevel);
  return [
    {
      id: 'skyscraper',
      kind: 'skyscraper',
      x: position.x,
      z: position.z,
      radius: SKYSCRAPER_PAD_RADIUS,
      cost: getSkyscraperCost(state.skyscraperLevel + 1),
      bank: state.purchaseBanks.skyscraper ?? 0,
      locked:
        hasActiveLoan(state) ||
        !state.loans.some((loan) => loan.remaining <= 0.005),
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
    ...getCoopStations(state),
    ...getAutomationStations(state),
    ...getSkyscraperStation(state),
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

function parseCoopIndex(stationId: string): number {
  return parseCoopStationIndex(stationId);
}

function bumpCoopLevel(
  state: GameState,
  station: PurchaseStation,
  field: 'quotaLevel' | 'storageLevel',
): void {
  const coop = state.coops[parseCoopIndex(station.id)];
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
    const coop = state.coops[parseCoopIndex(station.id)];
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

function completeStation(state: GameState, station: PurchaseStation): void {
  if (completeCoopStation(state, station)) {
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
  if (station.kind === 'skyscraper') {
    state.skyscraperLevel = Math.min(
      SKYSCRAPER_MAX_LEVEL,
      state.skyscraperLevel + 1,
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
export function updatePurchaseBanks(state: GameState, dt: number): void {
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
    completeStation(state, station);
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
    completeStation(state, updated);
  }
}
