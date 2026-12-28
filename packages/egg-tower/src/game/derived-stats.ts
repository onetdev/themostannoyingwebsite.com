import {
  buildingsConfig,
  customersConfig,
  economyConfig,
  farmConfig,
  productionConfig,
  simulationConfig,
  truckConfig,
  weaselsConfig,
} from '#/config';
import { tileCenter } from '#/game/layout/grid';
import { FARM_BOUNDS, FARM_LAYOUT, pointAtTile } from '#/game/layout/positions';
import {
  PAD_TILES,
  WHEAT_CLUMP_TILE_COLS,
  WHEAT_CLUMP_TILE_ROWS,
} from '#/game/layout/tile-map';
import {
  AUTOMATION_DEFINITIONS,
  type AutomationId,
  UPGRADE_DEFINITIONS,
  type UpgradeId,
} from '#/game/progression';
import type {
  BuildingsState,
  GameState,
  GameStats,
  UpgradeLevels,
  Vec2,
} from '#/game/types';

export interface DerivedStats {
  capacity: number;
  moveSpeed: number;
  employeeCapacity: number;
  employeeSpeed: number;
  rawPrice: number;
  cookedPrice: number;
  customerDemand: number;
  customerPatience: number;
  customerSpawnMin: number;
  customerSpawnMax: number;
  queueCapacity: number;
  queueStandCapacity: number;
  starChance: number;
  kitchenRawCapacity: number;
  kitchenCookedCapacity: number;
  cookBatch: number;
  cookDuration: number;
  purchaseBankRate: number;
  millDuration: number;
  bakeDuration: number;
  cheeseChurnDuration: number;
  butterChurnDuration: number;
  breadPrice: number;
  milkPrice: number;
  cheesePrice: number;
  butterPrice: number;
  rotMultiplier: number;
  wheatRegrowSeconds: number;
  wheatYield: number;
  handPickSeconds: number;
  weaselIntervalMultiplier: number;
  weaselProtectedHens: number;
  marketingStarChanceBonus: number;
  marketingOrderBonus: number;
  bakeryBatch: number;
  dairyBatch: number;
  breadCapacity: number;
  milkCapacity: number;
  trashCapacity: number;
}

function roundPrice(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getCoopLayInterval(): number {
  return buildingsConfig.coop.layIntervalSeconds;
}

/**
 * Coop egg capacity. Storage pads are one-time tiers on the coop: base 6, then
 * egg storage #1 -> 12, egg storage #2 -> 18. `storageLevel` stays accepted for
 * callers that pass the coop level.
 */
export function getCoopEggCapacity(storageTierOrLevel = 1): number {
  return (
    buildingsConfig.coop.baseCapacity +
    buildingsConfig.coop.capacityPerLevel *
      Math.min(2, Math.max(0, storageTierOrLevel - 1))
  );
}

/** Coop egg capacity from the two one-time storage pad flags. */
export function getCoopEggCapacityForBuildings(
  buildings: Pick<BuildingsState, 'eggStorage1' | 'eggStorage2'>,
): number {
  const tiers =
    1 + Number(buildings.eggStorage1) + Number(buildings.eggStorage2);
  return getCoopEggCapacity(tiers);
}

/** Max hens from the coop upgrade track (4 -> 8 -> 12). */
export function getHenCapacity(coopLevel: number): number {
  return (
    buildingsConfig.coop.henBaseCapacity +
    buildingsConfig.coop.henCapacityPerLevel *
      Math.min(2, Math.max(0, coopLevel - 1))
  );
}

export function getCoopUpgradeMaxLevel(): number {
  return buildingsConfig.upgrades.coopUpgradeMaxLevel;
}

export function getDataCenterCost(level: number): number {
  return Math.round(
    economyConfig.dataCenter.baseCost *
      economyConfig.dataCenter.costGrowth ** Math.max(0, level - 1),
  );
}

/**
 * Silo upgrade cost for buying the next level. Passing the current level (1 or
 * 2) returns the next tier's cost: 27 for level 2, 65 for level 3.
 */
export function getSiloCost(currentLevel: number): number {
  const index = Math.min(
    buildingsConfig.silo.upgradeCosts.length - 1,
    Math.max(0, Math.round(currentLevel) - 1),
  );
  return (
    buildingsConfig.silo.upgradeCosts[index] ??
    buildingsConfig.silo.upgradeCosts[0]
  );
}

export function getSiloCapacity(level: number): number {
  return (
    buildingsConfig.silo.baseCapacity +
    buildingsConfig.silo.capacityPerLevel * Math.max(0, level - 1)
  );
}

/** Cattle-area build cost (the old `dairy` pasture). */
export function getDairyCost(currentLevel: number): number {
  if (currentLevel <= 0) {
    return buildingsConfig.prices.dairy;
  }
  // Build-only in the new map: no in-place level purchases, but keep a stable
  // price for UI callers that ask for the next level.
  return Math.round(
    buildingsConfig.prices.dairy +
      currentLevel * buildingsConfig.prices.dairyNextLevel,
  );
}

export function getDairyCapacity(level: number): number {
  return (
    buildingsConfig.dairy.baseCapacity +
    buildingsConfig.dairy.capacityPerLevel * Math.max(0, level - 1)
  );
}

/** Milk storage tiers: milk-storage #1 -> 14, milk-storage #2 -> 18. */
export function getMilkStorageCapacity(
  buildings: Pick<BuildingsState, 'milkStorage1' | 'milkStorage2'>,
): number {
  const tier =
    1 + Number(buildings.milkStorage1) + Number(buildings.milkStorage2);
  return getDairyCapacity(tier);
}

/** One-time storage pad price for tier index 2 (#1) or 3 (#2). */
export function getStorageTierCost(tierLevel: number): number {
  const index = Math.min(
    buildingsConfig.storage.tierCosts.length - 1,
    Math.max(0, Math.round(tierLevel) - 1),
  );
  return (
    buildingsConfig.storage.tierCosts[index] ??
    buildingsConfig.storage.tierCosts[0]
  );
}

export function getBreadCapacity(
  buildings: Pick<BuildingsState, 'breadStorage1' | 'breadStorage2'>,
): number {
  const extra =
    buildingsConfig.storage.breadCapacityPerTier *
    (Number(buildings.breadStorage1) + Number(buildings.breadStorage2));
  return productionConfig.breadCapacity + extra;
}

export function getTrashCapacity(level: number): number {
  const safe = Math.min(
    buildingsConfig.trash.maxLevel,
    Math.max(1, Math.round(level)),
  );
  return (
    buildingsConfig.trash.baseCapacity +
    buildingsConfig.trash.capacityPerLevel * (safe - 1)
  );
}

export function getDairyPadPosition(): Vec2 {
  const tile = PAD_TILES['milk-storage-1'];
  return tile ? pointAtTile(tile) : FARM_LAYOUT.cattle;
}

export function getSiloPadPosition(): Vec2 {
  const tile = PAD_TILES['upgrade-silo'] ?? PAD_TILES['silo-capacity'];
  return tile ? pointAtTile(tile) : FARM_LAYOUT.silo;
}

/** Flat base-only truck prices (no market/kitchen/worker multipliers). */
export function getPickupTruckPrices(_upgrades?: UpgradeLevels): {
  raw: number;
  cooked: number;
} {
  return {
    raw: roundPrice(truckConfig.rawPrice),
    cooked: roundPrice(truckConfig.cookedPrice),
  };
}

/**
 * Wheat clumps sit on the two tile rows inside the field; x values are jittered
 * per row so rows are offset by a quarter tile like Minecraft crop rows.
 */
export function getWheatClumpPositions(): Vec2[] {
  const positions: Vec2[] = [];
  WHEAT_CLUMP_TILE_ROWS.forEach((tz) => {
    WHEAT_CLUMP_TILE_COLS.forEach((tx) => {
      positions.push(tileCenter(tx, tz));
    });
  });
  return positions;
}

/**
 * Cost of the next level of an upgrade track. Tracks with explicit per-level
 * costs (silo capacity: 27, 65) use their table; the rest follow the geometric
 * growth base.
 */
export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const definition = UPGRADE_DEFINITIONS[id];
  if (definition.costs) {
    const index = Math.max(0, Math.round(currentLevel) - 1);
    return (
      definition.costs[index] ??
      definition.costs[definition.costs.length - 1] ??
      definition.baseCost
    );
  }
  return Math.round(
    definition.baseCost *
      definition.costGrowth ** Math.max(0, currentLevel - 1),
  );
}

export function getDerivedStats(upgrades: UpgradeLevels): DerivedStats {
  const { kitchen, coldCellar, coop, silo, harvester, trash } = upgrades;
  const coldCellarLevel = Math.max(0, coldCellar - 1);
  const kitchenSpeed =
    1 + buildingsConfig.kitchen.cookDurationPerLevel * (kitchen - 1);
  void coop;
  void silo;
  void harvester;

  return {
    // Worker capacity/speed are fixed (the worker upgrade track is removed).
    capacity: simulationConfig.worker.capacity,
    moveSpeed: simulationConfig.worker.moveSpeed,
    employeeCapacity: simulationConfig.employees.baseCapacity,
    employeeSpeed: simulationConfig.employees.baseSpeed,
    rawPrice: roundPrice(economyConfig.prices.rawEgg),
    cookedPrice: roundPrice(economyConfig.prices.cookedEgg),
    customerDemand: customersConfig.demand,
    customerPatience: customersConfig.patienceSeconds,
    customerSpawnMin: customersConfig.spawnMinSeconds,
    customerSpawnMax: customersConfig.spawnMaxSeconds,
    queueCapacity: customersConfig.queue.capacity,
    queueStandCapacity: customersConfig.queue.standCapacity,
    starChance: customersConfig.starChance,
    kitchenRawCapacity:
      buildingsConfig.kitchen.baseRawCapacity +
      buildingsConfig.kitchen.capacityPerLevel * (kitchen - 1),
    kitchenCookedCapacity:
      buildingsConfig.kitchen.baseRawCapacity +
      buildingsConfig.kitchen.capacityPerLevel * (kitchen - 1),
    cookBatch:
      buildingsConfig.kitchen.baseBatch +
      buildingsConfig.kitchen.batchPerLevel * (kitchen - 1),
    cookDuration:
      buildingsConfig.kitchen.baseCookDurationSeconds / kitchenSpeed,
    // Flat base-only purchase banking rate ($12/s).
    purchaseBankRate: economyConfig.purchaseBank.baseRate,
    millDuration: productionConfig.flourMillSeconds / kitchenSpeed,
    bakeDuration: productionConfig.breadBakeSeconds / kitchenSpeed,
    cheeseChurnDuration: productionConfig.cheeseChurnSeconds / kitchenSpeed,
    butterChurnDuration: productionConfig.butterChurnSeconds / kitchenSpeed,
    breadPrice: roundPrice(economyConfig.prices.bread),
    milkPrice: roundPrice(economyConfig.prices.milk),
    cheesePrice: roundPrice(economyConfig.prices.cheese),
    butterPrice: roundPrice(economyConfig.prices.butter),
    rotMultiplier: Math.max(
      economyConfig.rot.minMultiplier,
      1 - economyConfig.rot.coldCellarReductionPerLevel * coldCellarLevel,
    ),
    wheatRegrowSeconds: farmConfig.wheat.clumpRegrowSeconds,
    wheatYield: farmConfig.wheat.baseYield,
    handPickSeconds: farmConfig.wheat.handPickSeconds,
    weaselIntervalMultiplier: 1,
    weaselProtectedHens: weaselsConfig.baseProtectedHens,
    marketingStarChanceBonus: economyConfig.marketing.starChanceBonus,
    marketingOrderBonus: economyConfig.marketing.orderBonus,
    // Bakery and dairy batch sizes are base-only in the new economy.
    bakeryBatch: 0,
    dairyBatch: 0,
    breadCapacity: productionConfig.breadCapacity,
    milkCapacity: buildingsConfig.dairy.productCapacity,
    trashCapacity: getTrashCapacity(trash),
  };
}

/**
 * Applies one-level building bonuses (well, storage tiers) that depend on
 * buildings state rather than upgrade tracks. Purely additive over the
 * upgrade-derived base values.
 */
export function getDerivedStatsForState(
  state: Pick<GameState, 'upgrades' | 'buildings'>,
): DerivedStats {
  const base = getDerivedStats(state.upgrades);
  const { buildings } = state;
  const well = buildings.wellBuilt;
  const coldCellarBuilt = buildings.coldCellar;
  const coldCellarLevel = Math.max(0, state.upgrades.coldCellar - 1);
  return {
    ...base,
    rotMultiplier: coldCellarBuilt
      ? base.rotMultiplier
      : Math.max(
          economyConfig.rot.minMultiplier,
          1 - economyConfig.rot.coldCellarReductionPerLevel * coldCellarLevel,
        ),
    wheatRegrowSeconds: well
      ? base.wheatRegrowSeconds * farmConfig.well.regrowMultiplier
      : base.wheatRegrowSeconds,
    wheatYield: well
      ? base.wheatYield + farmConfig.well.wheatYieldBonus
      : base.wheatYield,
    handPickSeconds: well
      ? base.handPickSeconds * farmConfig.well.handPickMultiplier
      : base.handPickSeconds,
    breadCapacity: getBreadCapacity(buildings),
    milkCapacity: getMilkStorageCapacity(buildings),
    trashCapacity: getTrashCapacity(state.upgrades.trash),
  };
}

/** Crew carrying capacity for a role; harvesters get a larger bin. */
export function getEmployeeCarryCapacity(
  _upgrades: UpgradeLevels,
  id: AutomationId | 'harvester',
): number {
  return id === 'harvester'
    ? simulationConfig.employees.baseCapacity +
        simulationConfig.harvester.bonusCapacity
    : simulationConfig.employees.baseCapacity;
}

export function hasBarn(state: Pick<GameState, 'buildings'>): boolean {
  return state.buildings.barnBuilt;
}

export function getAutomationRequirementProgress(
  stats: GameStats,
  id: AutomationId,
): { current: number; target: number; met: boolean } {
  const requirement = AUTOMATION_DEFINITIONS[id].requirement;
  if (!requirement) {
    return { current: 0, target: 0, met: true };
  }
  const current = stats[requirement.stat];
  return {
    current,
    target: requirement.target,
    met: current >= requirement.target,
  };
}

export function clampToFarmBounds(point: Vec2): Vec2 {
  return {
    x: Math.min(Math.max(point.x, FARM_BOUNDS.minX), FARM_BOUNDS.maxX),
    z: Math.min(Math.max(point.z, FARM_BOUNDS.minZ), FARM_BOUNDS.maxZ),
  };
}

/**
 * Worker-radius inset from the perimeter fence. The fenced farm edge is
 * physical: the worker body (radius) stops before the rails instead of
 * standing flush against the tile boundary where the model would overlap.
 */

/** Keeps a worker point inside the fenced farm area, clear of the fence. */
export function clampWorkerToFarmBounds(point: Vec2): Vec2 {
  return {
    x: Math.min(
      Math.max(
        point.x,
        FARM_BOUNDS.minX + simulationConfig.worker.fenceClearance,
      ),
      FARM_BOUNDS.maxX - simulationConfig.worker.fenceClearance,
    ),
    z: Math.min(
      Math.max(
        point.z,
        FARM_BOUNDS.minZ + simulationConfig.worker.fenceClearance,
      ),
      FARM_BOUNDS.maxZ - simulationConfig.worker.fenceClearance,
    ),
  };
}

export function distanceBetween(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
