import { tileCenter } from '../layout/grid';
import {
  CORN_CLUMP_TILE_COLS,
  CORN_CLUMP_TILE_ROWS,
  PAD_TILES,
} from '../layout/tile-map';
import type { GameState, GameStats, UpgradeLevels, Vec2 } from '../types';
import {
  BAKERY_BATCH_PER_LEVEL,
  BAKERY_SPEED_PER_LEVEL,
  BUTTER_PRICE,
  CHEESE_PRICE,
  COLD_CELLAR_ROT_REDUCTION_PER_LEVEL,
  COOKED_EGG_PRICE,
  COOKED_EGG_PRICE_PER_KITCHEN,
  COOKED_EGG_PRICE_PER_MARKET,
  COOP_BASE_CAPACITY,
  COOP_CAPACITY_PER_LEVEL,
  COOP_LAY_BASE_INTERVAL,
  COOP_QUOTA_BASE_COST,
  COOP_QUOTA_COST_GROWTH,
  COOP_STORAGE_BASE_COST,
  COOP_STORAGE_COST_GROWTH,
  CORN_CLUMP_REGROW_SECONDS,
  CORN_HAND_PICK_SECONDS,
  CORN_REGROW_PER_IRRIGATION_LEVEL,
  CORN_YIELD_PER_IRRIGATION_LEVEL,
  CORNBREAD_PRICE,
  DAIRY_BASE_CAPACITY,
  DAIRY_BATCH_PER_LEVEL,
  DAIRY_CAPACITY_PER_LEVEL,
  DAIRY_COST,
  DAIRY_SPEED_PER_LEVEL,
  DATA_CENTER_BASE_COST,
  DATA_CENTER_COST_GROWTH,
  EMPLOYEE_BASE_CAPACITY,
  EMPLOYEE_BASE_SPEED,
  EMPLOYEE_CAPACITY_PER_WORKER_LEVEL,
  EMPLOYEE_SPEED_PER_WORKER_LEVEL,
  GUARD_DOG_INTERVAL_MULTIPLIER_PER_LEVEL,
  GUARD_DOG_PROTECTED_HENS_PER_LEVEL,
  HAND_PICK_SPEED_PER_IRRIGATION_LEVEL,
  HEN_BASE_CAPACITY,
  HEN_CAPACITY_PER_LEVEL,
  KITCHEN_BASE_BAKE_DURATION,
  KITCHEN_BASE_BATCH,
  KITCHEN_BASE_CHURN_DURATION,
  KITCHEN_BASE_COOK_DURATION,
  KITCHEN_BASE_MILL_DURATION,
  KITCHEN_BASE_RAW_CAPACITY,
  KITCHEN_BATCH_PER_LEVEL,
  KITCHEN_CAPACITY_PER_LEVEL,
  KITCHEN_COOK_DURATION_PER_LEVEL,
  MARKETING_ORDER_BONUS_PER_LEVEL,
  MARKETING_STAR_CHANCE_PER_LEVEL,
  RAW_EGG_PRICE,
  RAW_EGG_PRICE_PER_MARKET,
  SILO_BASE_CAPACITY,
  SILO_BASE_COST,
  SILO_CAPACITY_PER_LEVEL,
  SILO_COST_GROWTH,
} from './balance';
import {
  FARM_BOUNDS,
  FARM_LAYOUT,
  PURCHASE_BANK_BASE_RATE,
  PURCHASE_BANK_RATE_PER_WORKER_LEVEL,
  pointAtTile,
} from './layout';
import {
  AUTOMATION_DEFINITIONS,
  type AutomationId,
  HARVESTER_BONUS_CAPACITY,
  PICKUP_TRUCK_COOKED_PER_KITCHEN,
  PICKUP_TRUCK_COOKED_PRICE,
  PICKUP_TRUCK_PRICE_PER_MARKET,
  PICKUP_TRUCK_RAW_PRICE,
  UPGRADE_DEFINITIONS,
  type UpgradeId,
  WEASEL_BASE_PROTECTED_HENS,
} from './progression';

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
  churnDuration: number;
  siloCapacity: number;
  dairyCapacity: number;
  cornbreadPrice: number;
  cheesePrice: number;
  butterPrice: number;
  rotMultiplier: number;
  cornRegrowSeconds: number;
  cornYield: number;
  handPickSeconds: number;
  weaselIntervalMultiplier: number;
  weaselProtectedHens: number;
  marketingOrderBonus: number;
  bakeryBatch: number;
  dairyBatch: number;
}

function roundPrice(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getCoopLayInterval(): number {
  return COOP_LAY_BASE_INTERVAL;
}

export function getCoopEggCapacity(storageLevel: number): number {
  return (
    COOP_BASE_CAPACITY + COOP_CAPACITY_PER_LEVEL * Math.max(0, storageLevel - 1)
  );
}

export function getHenCapacity(quotaLevel: number): number {
  return (
    HEN_BASE_CAPACITY + HEN_CAPACITY_PER_LEVEL * Math.max(0, quotaLevel - 1)
  );
}

export function getCoopQuotaCost(currentLevel: number): number {
  return Math.round(
    COOP_QUOTA_BASE_COST *
      COOP_QUOTA_COST_GROWTH ** Math.max(0, currentLevel - 1),
  );
}

export function getCoopStorageCost(currentLevel: number): number {
  return Math.round(
    COOP_STORAGE_BASE_COST *
      COOP_STORAGE_COST_GROWTH ** Math.max(0, currentLevel - 1),
  );
}

export function getDataCenterCost(level: number): number {
  return Math.round(
    DATA_CENTER_BASE_COST * DATA_CENTER_COST_GROWTH ** Math.max(0, level - 1),
  );
}

export function getSiloCost(currentLevel: number): number {
  return Math.round(
    SILO_BASE_COST * SILO_COST_GROWTH ** Math.max(0, currentLevel - 1),
  );
}

export function getSiloCapacity(level: number): number {
  return SILO_BASE_CAPACITY + SILO_CAPACITY_PER_LEVEL * Math.max(0, level - 1);
}

export function getDairyCost(currentLevel: number): number {
  return Math.round(DAIRY_COST + currentLevel * 80);
}

export function getDairyCapacity(level: number): number {
  return (
    DAIRY_BASE_CAPACITY + DAIRY_CAPACITY_PER_LEVEL * Math.max(0, level - 1)
  );
}

export function getDairyPadPosition(): Vec2 {
  const tile = PAD_TILES.dairy;
  return tile ? pointAtTile(tile) : FARM_LAYOUT.dairy;
}

export function getSiloPadPosition(): Vec2 {
  const tile = PAD_TILES.silo;
  return tile ? pointAtTile(tile) : FARM_LAYOUT.silo;
}

export function getPickupTruckPrices(upgrades: UpgradeLevels): {
  raw: number;
  cooked: number;
} {
  return {
    raw: roundPrice(
      PICKUP_TRUCK_RAW_PRICE +
        PICKUP_TRUCK_PRICE_PER_MARKET * (upgrades.market - 1),
    ),
    cooked: roundPrice(
      PICKUP_TRUCK_COOKED_PRICE +
        PICKUP_TRUCK_COOKED_PER_KITCHEN * (upgrades.kitchen - 1) +
        PICKUP_TRUCK_PRICE_PER_MARKET * (upgrades.market - 1),
    ),
  };
}

/**
 * Corn clumps sit on the two tile rows inside the field; x values are jittered
 * per row so rows are offset by a quarter tile like Minecraft crop rows.
 */
export function getCornClumpPositions(): Vec2[] {
  const positions: Vec2[] = [];
  CORN_CLUMP_TILE_ROWS.forEach((tz) => {
    CORN_CLUMP_TILE_COLS.forEach((tx) => {
      positions.push(tileCenter(tx, tz));
    });
  });
  return positions;
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const definition = UPGRADE_DEFINITIONS[id];
  return Math.round(
    definition.baseCost * definition.costGrowth ** (currentLevel - 1),
  );
}

export function getDerivedStats(upgrades: UpgradeLevels): DerivedStats {
  const {
    worker,
    market,
    kitchen,
    queue,
    coldCellar,
    irrigation,
    guardDog,
    marketing,
    bakery,
    dairy,
  } = upgrades;
  const coldCellarLevel = Math.max(0, coldCellar - 1);
  const irrigationLevel = Math.max(0, irrigation - 1);
  const guardDogLevel = Math.max(0, guardDog - 1);
  const marketingLevel = Math.max(0, marketing - 1);
  const bakeryLevel = Math.max(0, bakery - 1);
  const dairyLevel = Math.max(0, dairy - 1);

  return {
    capacity: 8 + 4 * (worker - 1),
    moveSpeed: 4.2 + 0.6 * (worker - 1),
    employeeCapacity:
      EMPLOYEE_BASE_CAPACITY +
      EMPLOYEE_CAPACITY_PER_WORKER_LEVEL * (worker - 1),
    employeeSpeed:
      EMPLOYEE_BASE_SPEED + EMPLOYEE_SPEED_PER_WORKER_LEVEL * (worker - 1),
    rawPrice: roundPrice(
      RAW_EGG_PRICE + RAW_EGG_PRICE_PER_MARKET * (market - 1),
    ),
    cookedPrice: roundPrice(
      COOKED_EGG_PRICE +
        COOKED_EGG_PRICE_PER_MARKET * (market - 1) +
        COOKED_EGG_PRICE_PER_KITCHEN * (kitchen - 1),
    ),
    customerDemand: 2 + 2 * (market - 1),
    customerPatience: 24 + 4 * (queue - 1),
    customerSpawnMin: Math.max(0.25, 2 - 0.35 * (queue - 1)),
    customerSpawnMax: Math.max(0.5, 3.6 - 0.6 * (queue - 1)),
    queueCapacity: 2 + queue,
    queueStandCapacity: 6 + 3 * (queue - 1),
    starChance:
      0.18 +
      0.02 * (queue - 1) +
      MARKETING_STAR_CHANCE_PER_LEVEL * marketingLevel,
    kitchenRawCapacity:
      KITCHEN_BASE_RAW_CAPACITY + KITCHEN_CAPACITY_PER_LEVEL * (kitchen - 1),
    kitchenCookedCapacity:
      KITCHEN_BASE_RAW_CAPACITY + KITCHEN_CAPACITY_PER_LEVEL * (kitchen - 1),
    cookBatch: KITCHEN_BASE_BATCH + KITCHEN_BATCH_PER_LEVEL * (kitchen - 1),
    cookDuration:
      KITCHEN_BASE_COOK_DURATION /
      (1 + KITCHEN_COOK_DURATION_PER_LEVEL * (kitchen - 1)),
    purchaseBankRate:
      PURCHASE_BANK_BASE_RATE +
      PURCHASE_BANK_RATE_PER_WORKER_LEVEL * (worker - 1),
    millDuration:
      KITCHEN_BASE_MILL_DURATION /
      (1 + KITCHEN_COOK_DURATION_PER_LEVEL * (kitchen - 1)),
    bakeDuration:
      KITCHEN_BASE_BAKE_DURATION /
      (1 +
        KITCHEN_COOK_DURATION_PER_LEVEL * (kitchen - 1) +
        BAKERY_SPEED_PER_LEVEL * bakeryLevel),
    churnDuration:
      KITCHEN_BASE_CHURN_DURATION /
      (1 +
        KITCHEN_COOK_DURATION_PER_LEVEL * (kitchen - 1) +
        DAIRY_SPEED_PER_LEVEL * dairyLevel),
    siloCapacity: getSiloCapacity(1),
    dairyCapacity: getDairyCapacity(1),
    cornbreadPrice: roundPrice(CORNBREAD_PRICE + 2 * (market - 1)),
    cheesePrice: roundPrice(CHEESE_PRICE + 2.5 * (market - 1)),
    butterPrice: roundPrice(BUTTER_PRICE + 2 * (market - 1)),
    rotMultiplier: Math.max(
      0.4,
      1 - COLD_CELLAR_ROT_REDUCTION_PER_LEVEL * coldCellarLevel,
    ),
    cornRegrowSeconds: Math.max(
      8,
      CORN_CLUMP_REGROW_SECONDS *
        (1 - CORN_REGROW_PER_IRRIGATION_LEVEL * irrigationLevel),
    ),
    cornYield: 1 + CORN_YIELD_PER_IRRIGATION_LEVEL * irrigationLevel,
    handPickSeconds: Math.max(
      0.5,
      CORN_HAND_PICK_SECONDS *
        (1 - HAND_PICK_SPEED_PER_IRRIGATION_LEVEL * irrigationLevel),
    ),
    weaselIntervalMultiplier:
      1 + GUARD_DOG_INTERVAL_MULTIPLIER_PER_LEVEL * guardDogLevel,
    weaselProtectedHens:
      WEASEL_BASE_PROTECTED_HENS +
      GUARD_DOG_PROTECTED_HENS_PER_LEVEL * guardDogLevel,
    marketingOrderBonus: MARKETING_ORDER_BONUS_PER_LEVEL * marketingLevel,
    bakeryBatch: BAKERY_BATCH_PER_LEVEL * bakeryLevel,
    dairyBatch: DAIRY_BATCH_PER_LEVEL * dairyLevel,
  };
}

/** Crew carrying capacity for a role; harvesters get a larger bin. */
export function getEmployeeCarryCapacity(
  upgrades: UpgradeLevels,
  id: AutomationId,
): number {
  const base = getDerivedStats(upgrades).employeeCapacity;
  return id === 'harvester' ? base + HARVESTER_BONUS_CAPACITY : base;
}

export function hasBarn(state: Pick<GameState, 'buildings'>): boolean {
  return state.buildings.barnBuilt;
}

export function getAutomationRequirementProgress(
  stats: GameStats,
  id: AutomationId,
): { current: number; target: number; met: boolean } {
  const { requirement } = AUTOMATION_DEFINITIONS[id];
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
export const WORKER_FENCE_CLEARANCE = 0.35;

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
