import { EGG_TOWER_CONFIG } from '#/config';
import { tileCenter } from '#/game/layout/grid';
import {
  PAD_TILES,
  WHEAT_CLUMP_TILE_COLS,
  WHEAT_CLUMP_TILE_ROWS,
} from '#/game/layout/tile-map';
import type {
  BuildingsState,
  GameState,
  GameStats,
  UpgradeLevels,
  Vec2,
} from '#/game/types';
import {
  BREAD_BAKE_SECONDS,
  BREAD_CAPACITY,
  BREAD_PRICE,
  BREAD_STORAGE_CAPACITY_PER_TIER,
  BUTTER_CHURN_SECONDS,
  BUTTER_PRICE,
  CHEESE_CHURN_SECONDS,
  CHEESE_PRICE,
  COLD_CELLAR_ROT_REDUCTION_PER_LEVEL,
  COOKED_EGG_PRICE,
  COOP_BASE_CAPACITY,
  COOP_CAPACITY_PER_LEVEL,
  COOP_UPGRADE_MAX_LEVEL,
  DAIRY_BASE_CAPACITY,
  DAIRY_CAPACITY_PER_LEVEL,
  DAIRY_PRODUCT_CAPACITY,
  DATA_CENTER_BASE_COST,
  DATA_CENTER_COST_GROWTH,
  EMPLOYEE_BASE_CAPACITY,
  EMPLOYEE_BASE_SPEED,
  FLOUR_MILL_SECONDS,
  HEN_BASE_CAPACITY,
  HEN_CAPACITY_PER_LEVEL,
  KITCHEN_BASE_BATCH,
  KITCHEN_BASE_COOK_DURATION,
  KITCHEN_BASE_RAW_CAPACITY,
  KITCHEN_BATCH_PER_LEVEL,
  KITCHEN_CAPACITY_PER_LEVEL,
  KITCHEN_COOK_DURATION_PER_LEVEL,
  LAY_INTERVAL_SECONDS,
  MILK_PRICE,
  RAW_EGG_PRICE,
  SILO_BASE_CAPACITY,
  SILO_CAPACITY_PER_LEVEL,
  SILO_UPGRADE_COSTS,
  STORAGE_TIER_COSTS,
  TRASH_BASE_CAPACITY,
  TRASH_CAPACITY_PER_LEVEL,
  TRASH_MAX_LEVEL,
  WELL_HAND_PICK_MULTIPLIER,
  WELL_REGROW_MULTIPLIER,
  WELL_WHEAT_YIELD_BONUS,
  WHEAT_CLUMP_REGROW_SECONDS,
  WHEAT_HAND_PICK_SECONDS,
} from './balance';
import { FARM_BOUNDS, FARM_LAYOUT, pointAtTile } from './layout';
import {
  AUTOMATION_DEFINITIONS,
  type AutomationId,
  HARVESTER_BONUS_CAPACITY,
  PICKUP_TRUCK_COOKED_PRICE,
  PICKUP_TRUCK_RAW_PRICE,
  UPGRADE_DEFINITIONS,
  type UpgradeId,
  WEASEL_BASE_PROTECTED_HENS,
} from './progression';

const economyConfig = EGG_TOWER_CONFIG.economy;
const farmConfig = EGG_TOWER_CONFIG.farm;
const customersConfig = EGG_TOWER_CONFIG.customers;
const simulationConfig = EGG_TOWER_CONFIG.simulation;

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
  return LAY_INTERVAL_SECONDS;
}

/**
 * Coop egg capacity. Storage pads are one-time tiers on the coop: base 6, then
 * egg storage #1 -> 12, egg storage #2 -> 18. `storageLevel` stays accepted for
 * callers that pass the coop level.
 */
export function getCoopEggCapacity(storageTierOrLevel = 1): number {
  return (
    COOP_BASE_CAPACITY +
    COOP_CAPACITY_PER_LEVEL * Math.min(2, Math.max(0, storageTierOrLevel - 1))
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
    HEN_BASE_CAPACITY +
    HEN_CAPACITY_PER_LEVEL * Math.min(2, Math.max(0, coopLevel - 1))
  );
}

export function getCoopUpgradeMaxLevel(): number {
  return COOP_UPGRADE_MAX_LEVEL;
}

export function getDataCenterCost(level: number): number {
  return Math.round(
    DATA_CENTER_BASE_COST * DATA_CENTER_COST_GROWTH ** Math.max(0, level - 1),
  );
}

/**
 * Silo upgrade cost for buying the next level. Passing the current level (1 or
 * 2) returns the next tier's cost: 27 for level 2, 65 for level 3.
 */
export function getSiloCost(currentLevel: number): number {
  const index = Math.min(
    SILO_UPGRADE_COSTS.length - 1,
    Math.max(0, Math.round(currentLevel) - 1),
  );
  return SILO_UPGRADE_COSTS[index] ?? economyConfig.siloUpgradeCosts[0];
}

export function getSiloCapacity(level: number): number {
  return SILO_BASE_CAPACITY + SILO_CAPACITY_PER_LEVEL * Math.max(0, level - 1);
}

/** Cattle-area build cost (the old `dairy` pasture). */
export function getDairyCost(currentLevel: number): number {
  if (currentLevel <= 0) {
    return economyConfig.dairyCost;
  }
  // Build-only in the new map: no in-place level purchases, but keep a stable
  // price for UI callers that ask for the next level.
  return Math.round(
    economyConfig.dairyCost +
      currentLevel * economyConfig.dairyNextLevelIncrement,
  );
}

export function getDairyCapacity(level: number): number {
  return (
    DAIRY_BASE_CAPACITY + DAIRY_CAPACITY_PER_LEVEL * Math.max(0, level - 1)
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
    STORAGE_TIER_COSTS.length - 1,
    Math.max(0, Math.round(tierLevel) - 1),
  );
  return STORAGE_TIER_COSTS[index] ?? STORAGE_TIER_COSTS[0];
}

export function getBreadCapacity(
  buildings: Pick<BuildingsState, 'breadStorage1' | 'breadStorage2'>,
): number {
  const extra =
    BREAD_STORAGE_CAPACITY_PER_TIER *
    (Number(buildings.breadStorage1) + Number(buildings.breadStorage2));
  return BREAD_CAPACITY + extra;
}

export function getTrashCapacity(level: number): number {
  const safe = Math.min(TRASH_MAX_LEVEL, Math.max(1, Math.round(level)));
  return TRASH_BASE_CAPACITY + TRASH_CAPACITY_PER_LEVEL * (safe - 1);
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
    raw: roundPrice(PICKUP_TRUCK_RAW_PRICE),
    cooked: roundPrice(PICKUP_TRUCK_COOKED_PRICE),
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
  const kitchenSpeed = 1 + KITCHEN_COOK_DURATION_PER_LEVEL * (kitchen - 1);
  void coop;
  void silo;
  void harvester;

  return {
    // Worker capacity/speed are fixed (the worker upgrade track is removed).
    capacity: economyConfig.workerCapacity,
    moveSpeed: economyConfig.workerMoveSpeed,
    employeeCapacity: EMPLOYEE_BASE_CAPACITY,
    employeeSpeed: EMPLOYEE_BASE_SPEED,
    rawPrice: roundPrice(RAW_EGG_PRICE),
    cookedPrice: roundPrice(COOKED_EGG_PRICE),
    customerDemand: customersConfig.demand,
    customerPatience: customersConfig.patienceSeconds,
    customerSpawnMin: customersConfig.spawnMinSeconds,
    customerSpawnMax: customersConfig.spawnMaxSeconds,
    queueCapacity: customersConfig.queueCapacity,
    queueStandCapacity: customersConfig.queueStandCapacity,
    starChance: customersConfig.starChance,
    kitchenRawCapacity:
      KITCHEN_BASE_RAW_CAPACITY + KITCHEN_CAPACITY_PER_LEVEL * (kitchen - 1),
    kitchenCookedCapacity:
      KITCHEN_BASE_RAW_CAPACITY + KITCHEN_CAPACITY_PER_LEVEL * (kitchen - 1),
    cookBatch: KITCHEN_BASE_BATCH + KITCHEN_BATCH_PER_LEVEL * (kitchen - 1),
    cookDuration: KITCHEN_BASE_COOK_DURATION / kitchenSpeed,
    // Flat base-only purchase banking rate ($12/s).
    purchaseBankRate: economyConfig.purchaseBankBaseRate,
    millDuration: FLOUR_MILL_SECONDS / kitchenSpeed,
    bakeDuration: BREAD_BAKE_SECONDS / kitchenSpeed,
    cheeseChurnDuration: CHEESE_CHURN_SECONDS / kitchenSpeed,
    butterChurnDuration: BUTTER_CHURN_SECONDS / kitchenSpeed,
    breadPrice: roundPrice(BREAD_PRICE),
    milkPrice: roundPrice(MILK_PRICE),
    cheesePrice: roundPrice(CHEESE_PRICE),
    butterPrice: roundPrice(BUTTER_PRICE),
    rotMultiplier: Math.max(
      economyConfig.minRotMultiplier,
      1 - COLD_CELLAR_ROT_REDUCTION_PER_LEVEL * coldCellarLevel,
    ),
    wheatRegrowSeconds: WHEAT_CLUMP_REGROW_SECONDS,
    wheatYield: farmConfig.wheatBaseYield,
    handPickSeconds: WHEAT_HAND_PICK_SECONDS,
    weaselIntervalMultiplier: 1,
    weaselProtectedHens: WEASEL_BASE_PROTECTED_HENS,
    marketingStarChanceBonus: economyConfig.marketingStarChanceBonus,
    marketingOrderBonus: economyConfig.marketingOrderBonus,
    // Bakery and dairy batch sizes are base-only in the new economy.
    bakeryBatch: 0,
    dairyBatch: 0,
    breadCapacity: BREAD_CAPACITY,
    milkCapacity: DAIRY_PRODUCT_CAPACITY,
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
          economyConfig.minRotMultiplier,
          1 - COLD_CELLAR_ROT_REDUCTION_PER_LEVEL * coldCellarLevel,
        ),
    wheatRegrowSeconds: well
      ? base.wheatRegrowSeconds * WELL_REGROW_MULTIPLIER
      : base.wheatRegrowSeconds,
    wheatYield: well
      ? base.wheatYield + WELL_WHEAT_YIELD_BONUS
      : base.wheatYield,
    handPickSeconds: well
      ? base.handPickSeconds * WELL_HAND_PICK_MULTIPLIER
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
    ? EMPLOYEE_BASE_CAPACITY + HARVESTER_BONUS_CAPACITY
    : EMPLOYEE_BASE_CAPACITY;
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
export const WORKER_FENCE_CLEARANCE = simulationConfig.workerFenceClearance;

/** Keeps a worker point inside the fenced farm area, clear of the fence. */
export function clampWorkerToFarmBounds(point: Vec2): Vec2 {
  return {
    x: Math.min(
      Math.max(point.x, FARM_BOUNDS.minX + WORKER_FENCE_CLEARANCE),
      FARM_BOUNDS.maxX - WORKER_FENCE_CLEARANCE,
    ),
    z: Math.min(
      Math.max(point.z, FARM_BOUNDS.minZ + WORKER_FENCE_CLEARANCE),
      FARM_BOUNDS.maxZ - WORKER_FENCE_CLEARANCE,
    ),
  };
}

export function distanceBetween(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
