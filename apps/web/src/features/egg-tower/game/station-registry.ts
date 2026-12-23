import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
  BAKERY_COST,
  BARN_PLOT_COST,
  BARN_WORLD_BOUNDS,
  CHICKEN_AREA_COST,
  COLD_CELLAR_COST,
  COW_PRICE,
  DAIRY_MAX_LEVEL,
  DAIRY_WORLD_BOUNDS,
  DATA_CENTER_MAX_LEVEL,
  DOG_HOUSE_COST,
  DUCK_COST,
  FARM_LAYOUT,
  FISH_COST,
  getAutomationRequirementProgress,
  getDairyCost,
  getDairyPadPosition,
  getDataCenterCost,
  getHenCapacity,
  getPadTile,
  getSiloCost,
  getSiloPadPosition,
  getStorageTierCost,
  getUpgradeCost,
  getUpgradeMaxLevel,
  HEN_COST,
  isUpgradeUnlocked,
  LAMP_POSTS,
  LAMP_PRICE,
  MARKETING_COST,
  MAX_COWS,
  PIER_COST,
  REQUEST_TRUCK_COST,
  SCYTHE_COST,
  SILO_MAX_LEVEL,
  UPGRADE_ORDER,
  upgradeStationId,
  WELL_COST,
} from './config';
import { areAllLoansPaidOff } from './economy';
import { tileCenter, tileRectCenter } from './layout/grid';
import { DATA_CENTER_NEXT_PAD_TILE, PAD_TILES } from './layout/tile-map';
import type { GameState, Vec2 } from './types';

export type PurchaseStationKind =
  | 'upgrade'
  | 'coop-hen'
  | 'egg-storage'
  | 'bread-storage'
  | 'milk-storage'
  | 'automation'
  | 'data-center'
  | 'data-center-story'
  | 'barn-plot'
  | 'chicken-area'
  | 'silo'
  | 'scythe'
  | 'bakery'
  | 'cold-cellar'
  | 'cattle-area'
  | 'marketing'
  | 'lamp'
  | 'cow'
  | 'well'
  | 'dog-house'
  | 'pier'
  | 'duck'
  | 'fish'
  | 'request-truck';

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
export const COW_STATION_ID = 'cow';
/** Legacy name from the old map (the cow pad now sits at the south-east corner). */
export const DAIRY_COW_STATION_ID = COW_STATION_ID;
export const SLEEP_STATION_ID = 'sleep';
export const PIER_STATION_ID = 'pier';
export const DUCK_STATION_ID = 'duck';
export const FISH_STATION_ID = 'fish';
/** The well pad keeps its authored map cell id. */
export const WELL_STATION_ID = 'well-irrigation';
export const DOG_HOUSE_STATION_ID = 'dog-house';
export const REQUEST_TRUCK_STATION_ID = 'request-truck';
export const DATA_CENTER_STATION_ID = 'data-center';
export const DATACENTER_STORY_STATION_ID = 'datacenter-story';
export const BARN_STATION_ID = 'barn-plot';
export const CHICKEN_AREA_STATION_ID = 'chicken-area';
export const BAKERY_STATION_ID = 'bakery';
export const COLD_CELLAR_STATION_ID = 'cold-cellar';
export const CATTLE_AREA_STATION_ID = 'cattle-area';
export const SCYTHE_STATION_ID = 'scythe';
export const COOP_UPGRADE_STATION_ID = 'upgrade-coop';
export const ADD_HEN_STATION_ID = 'add-hen';

export function lampStationId(index: number): string {
  return `lamp-${index}`;
}

/** Marketing campaign pad at its authored tile. */
export function getMarketingPadPosition(): Vec2 {
  return getPadPositionOrNull(MARKETING_STATION_ID) ?? tileCenter(-10, 21);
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

/** Cow purchase pad at the south-east corner, or its authored tile. */
export function getCowPadPosition(): Vec2 {
  const authored = getPadPositionOrNull(COW_STATION_ID);
  if (authored) {
    return authored;
  }
  return {
    x: DAIRY_WORLD_BOUNDS.maxX + 0.5,
    z: DAIRY_WORLD_BOUNDS.maxZ + 0.5,
  };
}

/** Legacy alias kept for callers that still ask for the dairy cow pad. */
export function getDairyCowPadPosition(): Vec2 {
  return getCowPadPosition();
}

export function getEggStoragePadPosition(tier: 1 | 2): Vec2 {
  return padPosition(`egg-storage-${tier}`);
}

export function getBreadStoragePadPosition(tier: 1 | 2): Vec2 {
  return padPosition(`bread-storage-${tier}`);
}

export function getMilkStoragePadPosition(tier: 1 | 2): Vec2 {
  return padPosition(`milk-storage-${tier}`);
}

export const PURCHASE_PAD_POSITIONS: Record<string, Vec2> = (() => {
  const positions: Record<string, Vec2> = {};
  for (const cellId of Object.keys(PAD_TILES)) {
    positions[cellId] = padPosition(cellId);
  }
  // Runtime station ids that differ from the authored map cell ids.
  for (const stationId of [
    'automation-autoCollector',
    'automation-autoCook',
    'automation-marketRunner',
    'automation-autoTrash',
    'automation-feeder',
    'automation-cat',
    'tool-scythe',
    'scythe',
    'silo-capacity',
    'barn-upgrade',
    'upgrade-kitchen',
    'cellar-capacity',
    'upgrade-coldCellar',
    'upgrade-silo',
    'upgrade-harvester',
    'upgrade-trash',
    'upgrade-coop',
    'silo-harvester',
    'feeder',
    'cat',
  ]) {
    const position = getPadPositionOrNull(stationId);
    if (position) {
      positions[stationId] = position;
    }
  }
  positions['barn-plot'] = {
    x: FARM_LAYOUT.kitchen.x,
    z: FARM_LAYOUT.kitchen.z,
  };
  positions['chicken-area'] = FARM_LAYOUT.coops[0] ?? { x: 9, z: 12 };
  positions['cattle-area'] = getDairyPadPosition();
  positions[MARKETING_STATION_ID] = getMarketingPadPosition();
  LAMP_POSTS.forEach((_post, index) => {
    positions[lampStationId(index)] = getLampPadPosition(index);
  });
  positions[COW_STATION_ID] = getCowPadPosition();
  positions[WELL_STATION_ID] = padPosition(WELL_STATION_ID);
  positions[DOG_HOUSE_STATION_ID] = padPosition(DOG_HOUSE_STATION_ID);
  positions[PIER_STATION_ID] = {
    x: FARM_LAYOUT.pier.x,
    z: FARM_LAYOUT.pier.z,
  };
  positions[SLEEP_STATION_ID] = padPosition('sleep');
  positions[REQUEST_TRUCK_STATION_ID] = padPosition('request-truck');
  positions[DATACENTER_STORY_STATION_ID] = getDataCenterPadPosition(0);
  return positions;
})();

/** Every purchase pad occupies one 1×1 tile, so its interaction radius is 0.5. */
export const PURCHASE_PAD_RADIUS = 0.5;
export const COOP_PAD_RADIUS = 0.5;
/**
 * Legacy coop pad descriptor kept minimal for imports; the old coop-hen/quota/
 * storage pads are replaced by `add-hen`, `upgrade-coop` and the egg storage
 * pads.
 */
export type CoopPadKind = 'hen';
export const DATA_CENTER_PAD_RADIUS = 0.5;
export const PIER_PAD_RADIUS = 2;

export function automationStationId(id: AutomationId): string {
  return `automation-${id}`;
}

export { upgradeStationId };

/** Tile center for the add-hen pad (`coop-0-hen` in the old registry). */
export function getCoopPadPosition(
  _coop: { x: number; z: number },
  _kind: CoopPadKind = 'hen',
): Vec2 {
  return padPosition(ADD_HEN_STATION_ID);
}

/** Kept for contract tests that iterate coop pads; only the add-hen pad remains. */
export function coopStationId(_coopIndex: number, _kind: CoopPadKind): string {
  return ADD_HEN_STATION_ID;
}

export function parseCoopStationIndex(stationId: string): number {
  return stationId === ADD_HEN_STATION_ID ? 0 : -1;
}

export function parseLampStationIndex(stationId: string): number | null {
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
    if (!isUpgradeUnlocked(id, state)) {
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

function eggStorageStation(
  state: GameState,
  tier: 1 | 2,
): PurchaseStation | null {
  if (!state.buildings.chickenArea) {
    return null;
  }
  const owned =
    tier === 1 ? state.buildings.eggStorage1 : state.buildings.eggStorage2;
  if (owned) {
    return null;
  }
  const previous = tier === 1 || state.buildings.eggStorage1;
  if (!previous) {
    return null;
  }
  const id = `egg-storage-${tier}`;
  const position = getEggStoragePadPosition(tier);
  return {
    id,
    kind: 'egg-storage',
    x: position.x,
    z: position.z,
    radius: PURCHASE_PAD_RADIUS,
    cost: getStorageTierCost(tier),
    bank: state.purchaseBanks[id] ?? 0,
    locked: false,
  };
}

function breadStorageStation(
  state: GameState,
  tier: 1 | 2,
): PurchaseStation | null {
  if (!state.buildings.bakery) {
    return null;
  }
  const owned =
    tier === 1 ? state.buildings.breadStorage1 : state.buildings.breadStorage2;
  if (owned) {
    return null;
  }
  if (tier === 2 && !state.buildings.breadStorage1) {
    return null;
  }
  const id = `bread-storage-${tier}`;
  const position = getBreadStoragePadPosition(tier);
  return {
    id,
    kind: 'bread-storage',
    x: position.x,
    z: position.z,
    radius: PURCHASE_PAD_RADIUS,
    cost: getStorageTierCost(tier),
    bank: state.purchaseBanks[id] ?? 0,
    locked: false,
  };
}

function milkStorageStation(
  state: GameState,
  tier: 1 | 2,
): PurchaseStation | null {
  if (!state.buildings.dairy.built) {
    return null;
  }
  const owned =
    tier === 1 ? state.buildings.milkStorage1 : state.buildings.milkStorage2;
  if (owned) {
    return null;
  }
  if (tier === 2 && !state.buildings.milkStorage1) {
    return null;
  }
  const id = `milk-storage-${tier}`;
  const position = getMilkStoragePadPosition(tier);
  return {
    id,
    kind: 'milk-storage',
    x: position.x,
    z: position.z,
    radius: PURCHASE_PAD_RADIUS,
    cost: getStorageTierCost(tier),
    bank: state.purchaseBanks[id] ?? 0,
    locked: false,
  };
}

function getStorageStations(state: GameState): PurchaseStation[] {
  return [
    eggStorageStation(state, 1),
    eggStorageStation(state, 2),
    breadStorageStation(state, 1),
    breadStorageStation(state, 2),
    milkStorageStation(state, 1),
    milkStorageStation(state, 2),
  ].filter((station): station is PurchaseStation => station !== null);
}

function getCoopStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  const coop = state.coops[0];
  if (!coop?.unlocked) {
    return stations;
  }
  const coopLevel = state.upgrades.coop;
  if (coop.hens < getHenCapacity(coopLevel)) {
    const position = getCoopPadPosition(coop, 'hen');
    stations.push({
      id: ADD_HEN_STATION_ID,
      kind: 'coop-hen',
      x: position.x,
      z: position.z,
      radius: COOP_PAD_RADIUS,
      cost: HEN_COST,
      bank: state.purchaseBanks[ADD_HEN_STATION_ID] ?? 0,
      locked: false,
    });
  }
  return stations;
}

export function getDataCenterPadPosition(_level: number): Vec2 {
  return tileCenter(DATA_CENTER_NEXT_PAD_TILE.tx, DATA_CENTER_NEXT_PAD_TILE.tz);
}

function getDataCenterStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  const unlocked = areAllLoansPaidOff(state);
  if (state.dataCenterLevel < 1) {
    // Block 1 is bought from the plot pad at the datacenter plot centre.
    const base = FARM_LAYOUT.dataCenter;
    stations.push({
      id: DATA_CENTER_STATION_ID,
      kind: 'data-center',
      x: base.x,
      z: base.z,
      radius: DATA_CENTER_PAD_RADIUS,
      cost: getDataCenterCost(1),
      bank: state.purchaseBanks[DATA_CENTER_STATION_ID] ?? 0,
      locked: !unlocked,
    });
  }
  if (
    state.dataCenterLevel >= 1 &&
    state.dataCenterLevel < DATA_CENTER_MAX_LEVEL
  ) {
    const position = getDataCenterPadPosition(state.dataCenterLevel);
    stations.push({
      id: DATACENTER_STORY_STATION_ID,
      kind: 'data-center-story',
      x: position.x,
      z: position.z,
      radius: DATA_CENTER_PAD_RADIUS,
      cost: getDataCenterCost(state.dataCenterLevel + 1),
      bank: state.purchaseBanks[DATACENTER_STORY_STATION_ID] ?? 0,
      locked: !unlocked,
    });
  }
  return stations;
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
        id: CHICKEN_AREA_STATION_ID,
        kind: 'chicken-area',
        position: PURCHASE_PAD_POSITIONS[CHICKEN_AREA_STATION_ID] ?? {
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
        id: SCYTHE_STATION_ID,
        kind: 'scythe',
        position: PURCHASE_PAD_POSITIONS[SCYTHE_STATION_ID] ?? {
          x: -3.5,
          z: 2.5,
        },
        radius: PURCHASE_PAD_RADIUS,
        cost: SCYTHE_COST,
        bank: state.purchaseBanks[SCYTHE_STATION_ID] ?? 0,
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
        cost: getSiloCost(buildings.silo.level),
        bank: buildings.silo.bank,
      }),
    );
  }
  if (!buildings.barnBuilt) {
    stations.push(
      buildingStation({
        id: BARN_STATION_ID,
        kind: 'barn-plot',
        position:
          PURCHASE_PAD_POSITIONS[BARN_STATION_ID] ?? FARM_LAYOUT.kitchen,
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
  stations.push(...getBarnBranchStations(state));
  return stations;
}

function getBarnBranchStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  const buildings = state.buildings;
  if (!buildings.bakery) {
    stations.push(
      buildingStation({
        id: BAKERY_STATION_ID,
        kind: 'bakery',
        position: PURCHASE_PAD_POSITIONS[BAKERY_STATION_ID] ?? {
          x: 0.5,
          z: 13,
        },
        radius: PURCHASE_PAD_RADIUS,
        cost: BAKERY_COST,
        bank: buildings.bakeryBank,
      }),
    );
  }
  if (!buildings.coldCellar) {
    stations.push(
      buildingStation({
        id: COLD_CELLAR_STATION_ID,
        kind: 'cold-cellar',
        position: PURCHASE_PAD_POSITIONS[COLD_CELLAR_STATION_ID] ?? {
          x: FARM_LAYOUT.coldCellar.tx + 0.5,
          z: FARM_LAYOUT.coldCellar.tz + 0.5,
        },
        radius: PURCHASE_PAD_RADIUS,
        cost: COLD_CELLAR_COST,
        bank: state.purchaseBanks[COLD_CELLAR_STATION_ID] ?? 0,
      }),
    );
  }
  if (!buildings.dairy.built) {
    stations.push(
      buildingStation({
        id: CATTLE_AREA_STATION_ID,
        kind: 'cattle-area',
        position: getDairyPadPosition(),
        radius: PURCHASE_PAD_RADIUS,
        cost: getDairyCost(0),
        bank: buildings.dairy.bank,
      }),
    );
  }
  // DAIRY_MAX_LEVEL tiers stay in the state for cattle-area GLB models.
  void DAIRY_MAX_LEVEL;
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

function getCowStation(state: GameState): PurchaseStation[] {
  const dairy = state.buildings.dairy;
  if (!dairy.built || dairy.cows >= MAX_COWS) {
    return [];
  }
  const position = getCowPadPosition();
  return [
    {
      id: COW_STATION_ID,
      kind: 'cow',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: COW_PRICE,
      bank: state.purchaseBanks[COW_STATION_ID] ?? 0,
      locked: false,
    },
  ];
}

function getOneTimeStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  const buildings = state.buildings;
  if (!buildings.wellBuilt) {
    stations.push(
      buildingStation({
        id: WELL_STATION_ID,
        kind: 'well',
        position: PURCHASE_PAD_POSITIONS[WELL_STATION_ID] ?? FARM_LAYOUT.well,
        radius: PURCHASE_PAD_RADIUS,
        cost: WELL_COST,
        bank: state.purchaseBanks[WELL_STATION_ID] ?? 0,
      }),
    );
  }
  if (!buildings.dogHouseBuilt) {
    stations.push(
      buildingStation({
        id: DOG_HOUSE_STATION_ID,
        kind: 'dog-house',
        position: PURCHASE_PAD_POSITIONS[DOG_HOUSE_STATION_ID] ?? {
          x: -2.5,
          z: 12.5,
        },
        radius: PURCHASE_PAD_RADIUS,
        cost: DOG_HOUSE_COST,
        bank: state.purchaseBanks[DOG_HOUSE_STATION_ID] ?? 0,
      }),
    );
  }
  if (!buildings.pierBuilt) {
    stations.push(
      buildingStation({
        id: PIER_STATION_ID,
        kind: 'pier',
        position: PURCHASE_PAD_POSITIONS[PIER_STATION_ID] ?? FARM_LAYOUT.pier,
        radius: PIER_PAD_RADIUS,
        cost: PIER_COST,
        bank: state.purchaseBanks[PIER_STATION_ID] ?? 0,
        width: FARM_LAYOUT.pier.width,
        depth: FARM_LAYOUT.pier.depth,
      }),
    );
  }
  if (!buildings.pondDuck) {
    stations.push(
      buildingStation({
        id: DUCK_STATION_ID,
        kind: 'duck',
        position: PURCHASE_PAD_POSITIONS[DUCK_STATION_ID] ?? {
          x: 0,
          z: 0,
        },
        radius: PURCHASE_PAD_RADIUS,
        cost: DUCK_COST,
        bank: state.purchaseBanks[DUCK_STATION_ID] ?? 0,
      }),
    );
  }
  if (!buildings.pondFish) {
    stations.push(
      buildingStation({
        id: FISH_STATION_ID,
        kind: 'fish',
        position: PURCHASE_PAD_POSITIONS[FISH_STATION_ID] ?? {
          x: 0,
          z: 0,
        },
        radius: PURCHASE_PAD_RADIUS,
        cost: FISH_COST,
        bank: state.purchaseBanks[FISH_STATION_ID] ?? 0,
      }),
    );
  }
  return stations;
}

function getRequestTruckStation(state: GameState): PurchaseStation[] {
  if (state.requestTruckCooldown > 0) {
    return [];
  }
  const position = PURCHASE_PAD_POSITIONS[REQUEST_TRUCK_STATION_ID];
  if (!position) {
    return [];
  }
  return [
    {
      id: REQUEST_TRUCK_STATION_ID,
      kind: 'request-truck',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: REQUEST_TRUCK_COST,
      bank: state.purchaseBanks[REQUEST_TRUCK_STATION_ID] ?? 0,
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
    ...getCowStation(state),
    ...getOneTimeStations(state),
    ...getRequestTruckStation(state),
    ...getUpgradeStations(state),
    ...getCoopStations(state),
    ...getStorageStations(state),
    ...getAutomationStations(state),
    ...getDataCenterStations(state),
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
