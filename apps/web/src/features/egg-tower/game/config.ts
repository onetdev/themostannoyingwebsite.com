import type { GameStats, UpgradeLevels, Vec2 } from './types';

export const EGG_TOWER_SAVE_VERSION = 1 as const;
export const EGG_TOWER_SAVE_KEY = 'egg-tower-save-v1';
export const EGG_TOWER_MAX_UPGRADE_LEVEL = 5;
export const CUSTOMER_COLOR_COUNT = 4;
export const MAX_STEP_SECONDS = 0.1;

export const FARM_BOUNDS = {
  minX: -9.2,
  maxX: 9.2,
  minZ: -6.2,
  maxZ: 6.2,
} as const;

export const FARM_LAYOUT = {
  workerStart: { x: 0, z: 0 },
  coops: [
    { id: 'coop-1', x: -7, z: -4 },
    { id: 'coop-2', x: -7, z: 0.5 },
    { id: 'coop-3', x: -7, z: 5 },
  ],
  kitchen: { x: 2.5, z: -4.5 },
  market: { x: 3.5, z: 4.5 },
} as const;

export const INTERACTION_RADIUS = {
  coop: 1.9,
  kitchen: 2.1,
  market: 2.2,
} as const;

export const UPGRADE_ORDER = ['coop', 'worker', 'market', 'kitchen'] as const;
export type UpgradeId = (typeof UPGRADE_ORDER)[number];

export const UPGRADE_DEFINITIONS: Record<
  UpgradeId,
  { baseCost: number; costGrowth: number }
> = {
  coop: { baseCost: 20, costGrowth: 1.6 },
  worker: { baseCost: 16, costGrowth: 1.55 },
  market: { baseCost: 28, costGrowth: 1.6 },
  kitchen: { baseCost: 24, costGrowth: 1.6 },
};

export const AUTOMATION_ORDER = [
  'autoCollector',
  'autoCook',
  'marketRunner',
] as const;
export type AutomationId = (typeof AUTOMATION_ORDER)[number];

type RequirementStat = 'eggsCollected' | 'eggsCooked' | 'eggsSold';

export const AUTOMATION_DEFINITIONS: Record<
  AutomationId,
  {
    cost: number;
    requirement: { stat: RequirementStat; target: number };
  }
> = {
  autoCollector: {
    cost: 60,
    requirement: { stat: 'eggsCollected', target: 8 },
  },
  autoCook: {
    cost: 120,
    requirement: { stat: 'eggsCooked', target: 2 },
  },
  marketRunner: {
    cost: 220,
    requirement: { stat: 'eggsSold', target: 12 },
  },
};

export interface DerivedStats {
  capacity: number;
  moveSpeed: number;
  coopLayInterval: number;
  coopCapacity: number;
  activeCoopCount: number;
  rawPrice: number;
  cookedPrice: number;
  customerDemand: number;
  customerPause: number;
  kitchenRawCapacity: number;
  kitchenCookedCapacity: number;
  cookDuration: number;
  autoCollectorInterval: number;
  autoCollectorBatch: number;
  marketRunnerInterval: number;
  marketRunnerBatch: number;
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const definition = UPGRADE_DEFINITIONS[id];
  return Math.round(
    definition.baseCost * definition.costGrowth ** (currentLevel - 1),
  );
}

export function getDerivedStats(upgrades: UpgradeLevels): DerivedStats {
  const { coop, worker, market, kitchen } = upgrades;

  return {
    capacity: 4 + 2 * (worker - 1),
    moveSpeed: 3.6 + 0.5 * (worker - 1),
    coopLayInterval: 4.5 / (1 + 0.3 * (coop - 1)),
    coopCapacity: 3 + (coop - 1),
    activeCoopCount: coop >= 3 ? 3 : 2,
    rawPrice: 2 + (market - 1),
    cookedPrice: 4 + (market - 1) + 2 * (kitchen - 1),
    customerDemand: 3 + 2 * (market - 1),
    customerPause: Math.max(1.2, 4 - 0.5 * (market - 1)),
    kitchenRawCapacity: 5 + 2 * (kitchen - 1),
    kitchenCookedCapacity: 4 + 2 * (kitchen - 1),
    cookDuration: Math.max(0.7, 3 - 0.4 * (kitchen - 1)),
    autoCollectorInterval: 1.6,
    autoCollectorBatch: 2,
    marketRunnerInterval: 1.5,
    marketRunnerBatch: 2,
  };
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

export function distanceBetween(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
