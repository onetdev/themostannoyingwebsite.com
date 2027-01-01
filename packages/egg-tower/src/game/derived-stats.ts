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
import { AUTOMATION_DEFINITIONS, type AutomationId } from '#/game/progression';
import type { GameState, GameStats, PurchaseLevels, Vec2 } from '#/game/types';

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
 * Coop egg capacity. Storage tiers are levels on the coop's `egg-storage`
 * track: base 6, then tier 1 -> 12, tier 2 -> 18.
 */
export function getCoopEggCapacity(storageTier = 0): number {
  return (
    buildingsConfig.coop.baseCapacity +
    buildingsConfig.coop.capacityPerLevel *
      Math.min(2, Math.max(0, storageTier))
  );
}

/** Coop egg capacity from the `egg-storage` track level. */
export function getCoopEggCapacityForPurchases(
  purchases: PurchaseLevels,
): number {
  return getCoopEggCapacity(purchases['egg-storage']);
}

/** Max hens from the chicken-area track (0 -> no coop, 1+ -> 4/8/12). */
export function getHenCapacity(coopLevel: number): number {
  return (
    buildingsConfig.coop.henBaseCapacity +
    buildingsConfig.coop.henCapacityPerLevel *
      Math.min(2, Math.max(0, coopLevel - 1))
  );
}

/** Silo wheat capacity for a track level (1+: 12, 24, 36). */
export function getSiloCapacity(level: number): number {
  return (
    buildingsConfig.silo.baseCapacity +
    buildingsConfig.silo.capacityPerLevel * Math.max(0, level - 1)
  );
}

export function getDairyCapacity(level: number): number {
  return (
    buildingsConfig.dairy.baseCapacity +
    buildingsConfig.dairy.capacityPerLevel * Math.max(0, level - 1)
  );
}

/** Milk storage tiers: tier 1 -> 14, tier 2 -> 18. */
export function getMilkStorageCapacity(purchases: PurchaseLevels): number {
  return getDairyCapacity(1 + purchases['milk-storage']);
}

/** Bread stock capacity: base 8 + 4 per bread-storage tier. */
export function getBreadCapacity(purchases: PurchaseLevels): number {
  return (
    productionConfig.breadCapacity +
    buildingsConfig.storage.breadCapacityPerTier * purchases['bread-storage']
  );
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
  return FARM_LAYOUT.cattle;
}

export function getSiloPadPosition(): Vec2 {
  const tile = PAD_TILES['upgrade-silo'] ?? PAD_TILES['silo-capacity'];
  return tile ? pointAtTile(tile) : FARM_LAYOUT.silo;
}

/** Flat base-only truck prices (no market/kitchen/worker multipliers). */
export function getPickupTruckPrices(): {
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

export function getDerivedStats(purchases: PurchaseLevels): DerivedStats {
  const kitchen = Math.max(1, Math.floor(purchases.kitchen));
  const coldCellarLevel = Math.max(0, Math.floor(purchases['cold-cellar']) - 1);
  const kitchenSpeed =
    1 + buildingsConfig.kitchen.cookDurationPerLevel * (kitchen - 1);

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
    breadCapacity: getBreadCapacity(purchases),
    milkCapacity: buildingsConfig.dairy.productCapacity,
    trashCapacity: getTrashCapacity(purchases.trash),
  };
}

/**
 * Applies the well bonus on top of the base stats. Storage capacity tracks
 * (`egg-storage`, `bread-storage`, `milk-storage`) feed their own capacity
 * helpers directly, and the cold-cellar reduction is already part of
 * `getDerivedStats` because its build and upgrade levels share one track.
 */
export function getDerivedStatsForState(
  state: Pick<GameState, 'purchases'>,
): DerivedStats {
  const base = getDerivedStats(state.purchases);
  const well = state.purchases.well >= 1;
  return {
    ...base,
    wheatRegrowSeconds: well
      ? base.wheatRegrowSeconds * farmConfig.well.regrowMultiplier
      : base.wheatRegrowSeconds,
    wheatYield: well
      ? base.wheatYield + farmConfig.well.wheatYieldBonus
      : base.wheatYield,
    handPickSeconds: well
      ? base.handPickSeconds * farmConfig.well.handPickMultiplier
      : base.handPickSeconds,
    breadCapacity: getBreadCapacity(state.purchases),
    milkCapacity: getMilkStorageCapacity(state.purchases),
  };
}

/** Crew carrying capacity for a role; harvesters get a larger bin. */
export function getEmployeeCarryCapacity(
  id: AutomationId | 'harvester',
): number {
  return id === 'harvester'
    ? simulationConfig.employees.baseCapacity +
        simulationConfig.harvester.bonusCapacity
    : simulationConfig.employees.baseCapacity;
}

export function hasBarn(state: Pick<GameState, 'purchases'>): boolean {
  return state.purchases.barn >= 1;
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
