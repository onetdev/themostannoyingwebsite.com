import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  BAKERY_COST,
  BARN_PLOT_COST,
  BARN_WORLD_BOUNDS,
  CHICKEN_AREA_COST,
  COLD_CELLAR_COST,
  COW_PRICE,
  DAIRY_MAX_LEVEL,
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
} from '../config';
import { areAllLoansPaidOff } from '../economy';
import type { GameState, Vec2 } from '../types';
import {
  ADD_HEN_STATION_ID,
  automationStationId,
  BAKERY_STATION_ID,
  BARN_STATION_ID,
  CATTLE_AREA_STATION_ID,
  CHICKEN_AREA_STATION_ID,
  COLD_CELLAR_STATION_ID,
  COOP_PAD_RADIUS,
  COW_STATION_ID,
  DATA_CENTER_PAD_RADIUS,
  DATA_CENTER_STATION_ID,
  DATACENTER_BLOCK_STATION_ID,
  DOG_HOUSE_STATION_ID,
  DUCK_STATION_ID,
  FISH_STATION_ID,
  getBreadStoragePadPosition,
  getCoopPadPosition,
  getCowPadPosition,
  getDataCenterPadPosition,
  getEggStoragePadPosition,
  getLampPadPosition,
  getMarketingPadPosition,
  getMilkStoragePadPosition,
  lampStationId,
  MARKETING_STATION_ID,
  PIER_PAD_RADIUS,
  PIER_STATION_ID,
  PURCHASE_PAD_POSITIONS,
  PURCHASE_PAD_RADIUS,
  type PurchaseStation,
  type PurchaseStationKind,
  padPosition,
  REQUEST_TRUCK_STATION_ID,
  SCYTHE_STATION_ID,
  WELL_STATION_ID,
} from './positions';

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
      id: DATACENTER_BLOCK_STATION_ID,
      kind: 'data-center-block',
      x: position.x,
      z: position.z,
      radius: DATA_CENTER_PAD_RADIUS,
      cost: getDataCenterCost(state.dataCenterLevel + 1),
      bank: state.purchaseBanks[DATACENTER_BLOCK_STATION_ID] ?? 0,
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
        position: PURCHASE_PAD_POSITIONS[CHICKEN_AREA_STATION_ID] ??
          FARM_LAYOUT.coops[0] ?? { x: 9, z: 3 },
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
        position:
          PURCHASE_PAD_POSITIONS[SCYTHE_STATION_ID] ??
          padPosition(SCYTHE_STATION_ID),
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
        position:
          PURCHASE_PAD_POSITIONS[BAKERY_STATION_ID] ?? FARM_LAYOUT.bakery,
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
        position:
          PURCHASE_PAD_POSITIONS[DOG_HOUSE_STATION_ID] ??
          padPosition(DOG_HOUSE_STATION_ID),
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
