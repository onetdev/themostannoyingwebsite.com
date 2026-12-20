import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
  BAKERY_COST,
  BARN_PLOT_COST,
  BARN_WORLD_BOUNDS,
  COOP_PLOT_HALF_DEPTH,
  COOP_PLOT_HALF_WIDTH,
  COOP_UPGRADE_MAX_LEVEL,
  COOP_WORLD_BOUNDS,
  DAIRY_MAX_LEVEL,
  DATA_CENTER_MAX_LEVEL,
  FARM_LAYOUT,
  getAutomationRequirementProgress,
  getCoopPlotCost,
  getCoopQuotaCost,
  getCoopStorageCost,
  getDairyCost,
  getDairyPadPosition,
  getDataCenterCost,
  getHenCapacity,
  getPadTile,
  getSiloCost,
  getSiloPadPosition,
  getUpgradeCost,
  getUpgradeMaxLevel,
  HEN_COST,
  SCYTHE_COST,
  SILO_MAX_LEVEL,
  UPGRADE_DEFINITIONS,
  UPGRADE_ORDER,
  type UpgradeId,
} from './config';
import { hasActiveLoan } from './economy';
import { tileRectCenter } from './layout/grid';
import { DATA_CENTER_NEXT_PAD_TILE } from './layout/tile-map';
import type { GameState, Vec2 } from './types';

export type PurchaseStationKind =
  | 'upgrade'
  | 'plot'
  | 'coop-hen'
  | 'coop-quota'
  | 'coop-storage'
  | 'automation'
  | 'data-center'
  | 'barn-plot'
  | 'silo'
  | 'scythe'
  | 'bakery'
  | 'dairy';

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

function padPosition(stationId: string): Vec2 {
  const tile = getPadTile(stationId);
  if (!tile) {
    throw new Error(`missing pad tile for ${stationId}`);
  }
  return tileRectCenter({ tx: tile.tx, tz: tile.tz, tw: 1, td: 1 });
}

export const PURCHASE_PAD_POSITIONS: Record<string, Vec2> = {
  'upgrade-worker': padPosition('upgrade-worker'),
  'upgrade-market': padPosition('upgrade-market'),
  'upgrade-kitchen': padPosition('upgrade-kitchen'),
  'upgrade-queue': padPosition('upgrade-queue'),
  'upgrade-coldCellar': padPosition('upgrade-coldCellar'),
  'upgrade-irrigation': padPosition('upgrade-irrigation'),
  'upgrade-guardDog': padPosition('upgrade-guardDog'),
  'upgrade-marketing': padPosition('upgrade-marketing'),
  'upgrade-bakery': padPosition('upgrade-bakery'),
  'upgrade-dairy': padPosition('upgrade-dairy'),
  'automation-autoCollector': padPosition('automation-autoCollector'),
  'automation-autoCook': padPosition('automation-autoCook'),
  'automation-marketRunner': padPosition('automation-marketRunner'),
  'automation-autoTrash': padPosition('automation-autoTrash'),
  'automation-farmhand': padPosition('automation-farmhand'),
  'automation-harvester': padPosition('automation-harvester'),
  'tool-scythe': padPosition('tool-scythe'),
  'barn-plot': { x: FARM_LAYOUT.kitchen.x, z: FARM_LAYOUT.kitchen.z },
  bakery: padPosition('bakery'),
};

/** Every purchase pad occupies one 1×1 tile, so its interaction radius is 0.5. */
export const PURCHASE_PAD_RADIUS = 0.5;
export const COOP_PAD_RADIUS = 0.5;
export const COOP_PAD_OFFSET_X = 1;
export const COOP_PAD_OFFSET_Z = COOP_PLOT_HALF_DEPTH + 0.5;
export type CoopPadKind = 'hen' | 'quota' | 'storage';
export const COOP_PAD_OFFSETS_X: Record<CoopPadKind, number> = {
  hen: -COOP_PAD_OFFSET_X,
  quota: 0,
  storage: COOP_PAD_OFFSET_X,
};
export const DATA_CENTER_PAD_RADIUS = 0.5;
/** Next data-center pad sits one tile east of the lot (not below it). */
export const DATA_CENTER_NEXT_PAD_OFFSET_X = 3;
export const DATA_CENTER_NEXT_PAD_OFFSET_Z = 0;

function dataCenterPadTile(level: number): ReturnType<typeof getPadTile> {
  return level > 0 ? DATA_CENTER_NEXT_PAD_TILE : null;
}

export function upgradeStationId(id: UpgradeId): string {
  return `upgrade-${id}`;
}

export function plotStationId(coopIndex: number): string {
  return `plot-${coopIndex}`;
}

export function automationStationId(id: AutomationId): string {
  return `automation-${id}`;
}

export function coopStationId(coopIndex: number, kind: CoopPadKind): string {
  return `coop-${coopIndex}-${kind}`;
}

export function getCoopPadPosition(
  coop: { x: number; z: number },
  kind: CoopPadKind,
): Vec2 {
  const bounds = COOP_WORLD_BOUNDS.find(
    (rect) =>
      coop.x >= rect.minX &&
      coop.x <= rect.maxX &&
      coop.z >= rect.minZ &&
      coop.z <= rect.maxZ,
  );
  if (bounds) {
    // Pad row sits on the tile row immediately south of the 4×4 coop yard:
    // hen on the left tile, quota in the middle, storage on the right.
    const offset = kind === 'hen' ? -1 : kind === 'storage' ? 1 : 0;
    return {
      x: (bounds.minX + bounds.maxX) / 2 + offset,
      z: bounds.maxZ + 0.5,
    };
  }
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
    // Building-dependent upgrades stay hidden until their prerequisite exists.
    const requirement = UPGRADE_DEFINITIONS[id];
    if (requirement.requiresBarn && !state.buildings.barnBuilt) {
      continue;
    }
    if (requirement.requiresBuilding === 'bakery' && !state.buildings.bakery) {
      continue;
    }
    if (
      requirement.requiresBuilding === 'dairy' &&
      !state.buildings.dairy.built
    ) {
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

export function getDataCenterPadPosition(level: number): Vec2 {
  const base = FARM_LAYOUT.dataCenter;
  if (level <= 0) {
    return { x: base.x, z: base.z };
  }
  const nextTile = dataCenterPadTile(level);
  if (nextTile) {
    return {
      x: nextTile.tx + 0.5,
      z: nextTile.tz + 0.5,
    };
  }
  return {
    x: base.x + DATA_CENTER_NEXT_PAD_OFFSET_X,
    z: base.z + DATA_CENTER_NEXT_PAD_OFFSET_Z,
  };
}

/** True until at least one loan was taken, fully repaid, and none is active. */
export function isDataCenterLocked(state: Pick<GameState, 'loans'>): boolean {
  const hasRepaidLoan = state.loans.some((loan) => loan.remaining <= 0.005);
  return hasActiveLoan(state) || !hasRepaidLoan;
}

function getDataCenterStation(state: GameState): PurchaseStation[] {
  if (state.dataCenterLevel >= DATA_CENTER_MAX_LEVEL) {
    return [];
  }
  const position = getDataCenterPadPosition(state.dataCenterLevel);
  return [
    {
      id: 'data-center',
      kind: 'data-center',
      x: position.x,
      z: position.z,
      radius: DATA_CENTER_PAD_RADIUS,
      cost: getDataCenterCost(state.dataCenterLevel + 1),
      bank: state.purchaseBanks['data-center'] ?? 0,
      locked: isDataCenterLocked(state),
    },
  ];
}

interface BuildingStationOptions {
  id: string;
  kind: PurchaseStationKind;
  position: Vec2;
  radius: number;
  cost: number;
  bank: number;
  locked?: boolean;
  width?: number;
  depth?: number;
}

function buildingStation(options: BuildingStationOptions): PurchaseStation {
  const { id, kind, position, radius, cost, bank, locked, width, depth } =
    options;
  return {
    id,
    kind,
    x: position.x,
    z: position.z,
    radius,
    cost,
    bank,
    locked: locked ?? false,
    ...(width !== undefined ? { width } : {}),
    ...(depth !== undefined ? { depth } : {}),
  };
}

function getBuildingStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  const buildings = state.buildings;
  // Scythe and silo upgrades are offered from the very start: the silo is
  // pre-built at level 1 and the scythe unlocks the corn loop immediately.
  if (!buildings.scythe) {
    stations.push(
      buildingStation({
        id: 'tool-scythe',
        kind: 'scythe',
        position: PURCHASE_PAD_POSITIONS['tool-scythe'] ?? { x: -3.5, z: 2.5 },
        radius: PURCHASE_PAD_RADIUS,
        cost: SCYTHE_COST,
        bank: state.purchaseBanks['tool-scythe'] ?? 0,
      }),
    );
  }
  if (!buildings.silo.built) {
    stations.push(
      buildingStation({
        id: 'silo',
        kind: 'silo',
        position: getSiloPadPosition(),
        radius: PURCHASE_PAD_RADIUS,
        cost: getSiloCost(1),
        bank: buildings.silo.bank,
      }),
    );
  } else if (buildings.silo.level < SILO_MAX_LEVEL) {
    stations.push(
      buildingStation({
        id: 'silo',
        kind: 'silo',
        position: getSiloPadPosition(),
        radius: PURCHASE_PAD_RADIUS,
        cost: getSiloCost(buildings.silo.level + 1),
        bank: buildings.silo.bank,
      }),
    );
  }
  if (!buildings.barnBuilt) {
    stations.push(
      buildingStation({
        id: 'barn-plot',
        kind: 'barn-plot',
        position: PURCHASE_PAD_POSITIONS['barn-plot'] ?? FARM_LAYOUT.kitchen,
        radius: Math.min(
          (BARN_WORLD_BOUNDS.maxX - BARN_WORLD_BOUNDS.minX) / 2,
          (BARN_WORLD_BOUNDS.maxZ - BARN_WORLD_BOUNDS.minZ) / 2,
        ),
        cost: BARN_PLOT_COST,
        bank: buildings.barnBank,
        width: BARN_WORLD_BOUNDS.maxX - BARN_WORLD_BOUNDS.minX,
        depth: BARN_WORLD_BOUNDS.maxZ - BARN_WORLD_BOUNDS.minZ,
      }),
    );
    // The rest of the barn branch stays locked until the barn exists.
    return stations;
  }
  if (!buildings.bakery) {
    stations.push(
      buildingStation({
        id: 'bakery',
        kind: 'bakery',
        position: PURCHASE_PAD_POSITIONS.bakery ?? { x: -2.5, z: -2.5 },
        radius: PURCHASE_PAD_RADIUS,
        cost: BAKERY_COST,
        bank: buildings.bakeryBank,
      }),
    );
  }
  if (!buildings.dairy.built) {
    stations.push(
      buildingStation({
        id: 'dairy',
        kind: 'dairy',
        position: getDairyPadPosition(),
        radius: PURCHASE_PAD_RADIUS,
        cost: getDairyCost(0),
        bank: buildings.dairy.bank,
      }),
    );
  } else if (buildings.dairy.level < DAIRY_MAX_LEVEL) {
    stations.push(
      buildingStation({
        id: 'dairy',
        kind: 'dairy',
        position: getDairyPadPosition(),
        radius: PURCHASE_PAD_RADIUS,
        cost: getDairyCost(buildings.dairy.level),
        bank: buildings.dairy.bank,
      }),
    );
  }
  return stations;
}

function getAutomationStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  for (const id of AUTOMATION_ORDER) {
    if (state.automation[id]) {
      continue;
    }
    if (
      !state.buildings.barnBuilt &&
      (id === 'autoCook' || id === 'marketRunner')
    ) {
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
    ...getBuildingStations(state),
    ...getUpgradeStations(state),
    ...getPlotStations(state),
    ...getCoopStations(state),
    ...getAutomationStations(state),
    ...getDataCenterStation(state),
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
export { parseCoopStationIndex };
