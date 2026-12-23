import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
  BAKERY_COST,
  BARN_PLOT_COST,
  BARN_WORLD_BOUNDS,
  CHICKEN_AREA_COST,
  COOP_UPGRADE_MAX_LEVEL,
  COW_PRICE,
  DAIRY_MAX_LEVEL,
  DAIRY_WORLD_BOUNDS,
  DATA_CENTER_MAX_LEVEL,
  FARM_LAYOUT,
  getAutomationRequirementProgress,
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
  LAMP_POSTS,
  LAMP_PRICE,
  MARKETING_COST,
  MAX_COWS,
  SCYTHE_COST,
  SILO_MAX_LEVEL,
  UPGRADE_DEFINITIONS,
  UPGRADE_ORDER,
  type UpgradeId,
} from './config';
import { areAllLoansPaidOff } from './economy';
import { tileCenter, tileRectCenter } from './layout/grid';
import { DATA_CENTER_NEXT_PAD_TILE, PAD_TILES } from './layout/tile-map';
import type { GameState, Vec2 } from './types';

export type PurchaseStationKind =
  | 'upgrade'
  | 'coop-hen'
  | 'coop-quota'
  | 'coop-storage'
  | 'automation'
  | 'data-center'
  | 'barn-plot'
  | 'chicken-area'
  | 'silo'
  | 'scythe'
  | 'bakery'
  | 'dairy'
  | 'marketing'
  | 'lamp'
  | 'cow';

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

/** Authored pad tile center, or null while the layout sheet has no tile yet. */
function getPadPositionOrNull(stationId: string): Vec2 | null {
  const tile = getPadTile(stationId);
  return tile ? tileCenter(tile.tx, tile.tz) : null;
}

export const MARKETING_STATION_ID = 'marketing';
export const DAIRY_COW_STATION_ID = 'dairy-cow';

export function lampStationId(index: number): string {
  return `lamp-${index}`;
}

/** Temporary marketing campaign pad (falls back to the old marketing tile). */
export function getMarketingPadPosition(): Vec2 {
  return getPadPositionOrNull(MARKETING_STATION_ID) ?? tileCenter(-5, 7);
}

/**
 * Lamp pad sits beside its lamp post. Layout tiles are preferred once authored;
 * until then the pad is offset just south of the post.
 */
export function getLampPadPosition(index: number): Vec2 {
  const authored = getPadPositionOrNull(lampStationId(index));
  if (authored) {
    return authored;
  }
  const post = LAMP_POSTS[index];
  return post ? { x: post.x, z: post.z + 0.5 } : { x: 0, z: 0 };
}

/** Cow purchase pad just outside the dairy pasture, or its authored tile. */
export function getDairyCowPadPosition(): Vec2 {
  const authored = getPadPositionOrNull(DAIRY_COW_STATION_ID);
  if (authored) {
    return authored;
  }
  return {
    x: DAIRY_WORLD_BOUNDS.maxX + 0.5,
    z: (DAIRY_WORLD_BOUNDS.minZ + DAIRY_WORLD_BOUNDS.maxZ) / 2,
  };
}

export const PURCHASE_PAD_POSITIONS: Record<string, Vec2> = {
  ...Object.fromEntries(
    Object.keys(PAD_TILES).map((stationId) => [
      stationId,
      padPosition(stationId),
    ]),
  ),
  'barn-plot': { x: FARM_LAYOUT.kitchen.x, z: FARM_LAYOUT.kitchen.z },
  'chicken-area': FARM_LAYOUT.coops[0] ?? { x: 9, z: 12 },
  [MARKETING_STATION_ID]: getMarketingPadPosition(),
  ...Object.fromEntries(
    LAMP_POSTS.map((_post, index) => [
      lampStationId(index),
      getLampPadPosition(index),
    ]),
  ),
  [DAIRY_COW_STATION_ID]: getDairyCowPadPosition(),
};

/** Every purchase pad occupies one 1×1 tile, so its interaction radius is 0.5. */
export const PURCHASE_PAD_RADIUS = 0.5;
export const COOP_PAD_RADIUS = 0.5;
/** Horizontal spacing between the three coop pads on the chicken yard's west side. */
export const COOP_PAD_OFFSET_X = 0;
export const COOP_PAD_OFFSET_Z = 0;
export type CoopPadKind = 'hen' | 'quota' | 'storage';
const COOP_PAD_TILE_OFFSETS: Record<CoopPadKind, { dx: number; dz: number }> = {
  hen: { dx: 0, dz: 2 },
  quota: { dx: 0, dz: 1 },
  storage: { dx: 0, dz: 0 },
};
export const DATA_CENTER_PAD_RADIUS = 0.5;

export function upgradeStationId(id: UpgradeId): string {
  return `upgrade-${id}`;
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
  const tile = PAD_TILES[coopStationId(0, kind)];
  if (tile) {
    return tileCenter(tile.tx, tile.tz);
  }
  const offset = COOP_PAD_TILE_OFFSETS[kind];
  return { x: coop.x - 4 + offset.dx + 0.5, z: coop.z - 2 + offset.dz + 0.5 };
}

function parseCoopStationIndex(stationId: string): number {
  const match = /^coop-(\d+)-(hen|quota|storage)$/.exec(stationId);
  return match ? Number(match[1]) : -1;
}

function parseLampStationIndex(stationId: string): number | null {
  const match = /^lamp-(\d+)$/.exec(stationId);
  if (!match) {
    return null;
  }
  const index = Number(match[1]);
  return Number.isInteger(index) && index >= 0 && index < LAMP_POSTS.length
    ? index
    : null;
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
  if (level <= 0) {
    const base = FARM_LAYOUT.dataCenter;
    return { x: base.x, z: base.z };
  }
  return tileCenter(DATA_CENTER_NEXT_PAD_TILE.tx, DATA_CENTER_NEXT_PAD_TILE.tz);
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
      // Unlocks once at least one taken loan is fully repaid and none is active.
      locked: !areAllLoansPaidOff(state),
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
  if (!buildings.chickenArea) {
    stations.push(
      buildingStation({
        id: 'chicken-area',
        kind: 'chicken-area',
        position: PURCHASE_PAD_POSITIONS['chicken-area'] ?? {
          x: FARM_LAYOUT.coops[0]?.x ?? 9,
          z: FARM_LAYOUT.coops[0]?.z ?? 12,
        },
        radius: PURCHASE_PAD_RADIUS,
        cost: CHICKEN_AREA_COST,
        bank: buildings.chickenBank,
        width: FARM_LAYOUT.chickenArea.tw,
        depth: FARM_LAYOUT.chickenArea.td,
      }),
    );
  }
  // Scythe and silo upgrades are offered from the very start: the silo is
  // pre-built at level 1 and the scythe unlocks the wheat loop immediately.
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

function getMarketingStation(state: GameState): PurchaseStation[] {
  if (state.marketingRemaining > 0) {
    return [];
  }
  const position = getMarketingPadPosition();
  return [
    {
      id: MARKETING_STATION_ID,
      kind: 'marketing',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: MARKETING_COST,
      bank: state.purchaseBanks[MARKETING_STATION_ID] ?? 0,
      locked: false,
    },
  ];
}

function getLampStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  LAMP_POSTS.forEach((_post, index) => {
    if (state.lamps[index]) {
      return;
    }
    const id = lampStationId(index);
    const position = getLampPadPosition(index);
    stations.push({
      id,
      kind: 'lamp',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: LAMP_PRICE,
      bank: state.purchaseBanks[id] ?? 0,
      locked: false,
    });
  });
  return stations;
}

function getDairyCowStation(state: GameState): PurchaseStation[] {
  const dairy = state.buildings.dairy;
  if (!dairy.built || dairy.cows >= MAX_COWS) {
    return [];
  }
  const position = getDairyCowPadPosition();
  return [
    {
      id: DAIRY_COW_STATION_ID,
      kind: 'cow',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: COW_PRICE,
      bank: state.purchaseBanks[DAIRY_COW_STATION_ID] ?? 0,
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
    if (
      !state.buildings.barnBuilt &&
      (id === 'autoCollector' || id === 'autoCook')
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
    ...getMarketingStation(state),
    ...getLampStations(state),
    ...getDairyCowStation(state),
    ...getUpgradeStations(state),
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
export { parseCoopStationIndex, parseLampStationIndex };
