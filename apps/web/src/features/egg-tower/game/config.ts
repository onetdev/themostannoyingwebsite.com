import type { GameStats, LoanMilestoneId, UpgradeLevels, Vec2 } from './types';

export const EGG_TOWER_SAVE_VERSION = 2 as const;
export const EGG_TOWER_SAVE_KEY = 'egg-tower-save-v2';
export const EGG_TOWER_MAX_UPGRADE_LEVEL = 5;
export const CUSTOMER_COLOR_COUNT = 4;
export const MAX_STEP_SECONDS = 0.1;
export const STAR_BONUS_MULTIPLIER = 2;
export const CUSTOMER_WALK_SPEED = 2.4;
export const CUSTOMER_ARRIVE_DISTANCE = 0.08;

// One real-world minute is compressed into one in-game day.
export const DAY_SECONDS = 60;

export const LOAN_PRINCIPAL = 25_000;
export const LOAN_GARNISH_RATE = 0.25;
export const LOAN_MILESTONES: readonly {
  id: LoanMilestoneId;
  threshold: number;
}[] = [
  { id: 'coopYard', threshold: 5_000 },
  { id: 'pond', threshold: 10_000 },
  { id: 'barn', threshold: 17_500 },
  { id: 'land', threshold: LOAN_PRINCIPAL },
];

export const RAW_EGG_PRICE = 1;
export const COOKED_EGG_PRICE = 3;
export const HEN_COST = 25;
export const FEED_COST_PER_HEN_PER_MINUTE = 0.15;

// Standing on a purchase pad (plot outline or station pad) moves wallet money
// into that purchase's bank at this dollar-per-second rate.
export const COOP_PLOT_HALF_WIDTH = 1.15;
export const COOP_PLOT_HALF_DEPTH = 1.05;
export const PURCHASE_BANK_BASE_RATE = 12;
export const PURCHASE_BANK_RATE_PER_WORKER_LEVEL = 3;

// Employees skirt the farm buildings along a central north-south spine.
export const SPINE_X = 0.6;

export const FARM_BOUNDS = {
  minX: -11.0,
  maxX: 11.0,
  minZ: -6.4,
  maxZ: 5.4,
} as const;

export const FARM_LAYOUT = {
  workerStart: { x: 0.2, z: 0.6 },
  coops: [
    { id: 'coop-1', x: 3.6, z: -4.75 },
    { id: 'coop-2', x: 8.9, z: -4.75 },
    { id: 'coop-3', x: 3.6, z: -0.6 },
    { id: 'coop-4', x: 3.6, z: 3.75 },
    { id: 'coop-5', x: 8.9, z: 3.75 },
  ],
  kitchen: { x: -8.2, z: -2.6 },
  market: { x: -3.4, z: 5.35 },
  pond: { x: 8.8, z: 1.5, width: 2.8, depth: 0.95 },
  gate: { x: 3.6, z: 6.0, width: 2 },
  cornfield: { minZ: -24.0, maxZ: -7.2 },
} as const;

export const QUEUE_SLOTS: readonly Vec2[] = Array.from(
  { length: 7 },
  (_, index) => ({
    x: FARM_LAYOUT.market.x - index * 1.0,
    z: 7.25,
  }),
);

export const QUEUE_STAND: Vec2 = { x: -8.4, z: 4.1 };
export const CUSTOMER_SPAWN: Vec2 = { x: -13.6, z: 7.25 };
export const CUSTOMER_EXIT: Vec2 = { x: 13.6, z: 7.25 };
export const QUEUE_FRONT_FACING = Math.PI;
export const CORNFIELD_MIN_Z = -9.6;

export function getQueueSlot(index: number): Vec2 {
  const safeIndex = Math.min(Math.max(index, 0), QUEUE_SLOTS.length - 1);
  return QUEUE_SLOTS[safeIndex] ?? QUEUE_SLOTS[0] ?? { x: -3.4, z: 7.25 };
}

export const INTERACTION_RADIUS = {
  coop: 1.9,
  kitchen: 2.8,
  market: 2.2,
  stand: 1.3,
} as const;

export const STATION_POINTS = {
  kitchen: { x: FARM_LAYOUT.kitchen.x + 2.15, z: FARM_LAYOUT.kitchen.z + 0.25 },
  stand: { x: QUEUE_STAND.x, z: QUEUE_STAND.z - 0.65 },
  market: { x: FARM_LAYOUT.market.x, z: FARM_LAYOUT.market.z - 1.35 },
} as const;

export function getCoopFrontPoint(coop: { x: number; z: number }): Vec2 {
  return { x: coop.x, z: coop.z + 1.55 };
}

export const UPGRADE_ORDER = [
  'coop',
  'worker',
  'market',
  'kitchen',
  'queue',
] as const;
export type UpgradeId = (typeof UPGRADE_ORDER)[number];

export const UPGRADE_DEFINITIONS: Record<
  UpgradeId,
  { baseCost: number; costGrowth: number }
> = {
  coop: { baseCost: 50, costGrowth: 1.7 },
  worker: { baseCost: 45, costGrowth: 1.6 },
  market: { baseCost: 90, costGrowth: 1.7 },
  kitchen: { baseCost: 80, costGrowth: 1.7 },
  queue: { baseCost: 60, costGrowth: 1.6 },
};

// Plot 1 is the starting coop; plots 2-5 are bought one at a time.
export const COOP_PLOT_COSTS: readonly number[] = [0, 250, 750, 2_000, 5_000];

export function getCoopPlotCost(index: number): number | null {
  return COOP_PLOT_COSTS[index] ?? null;
}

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
    wagePerMinute: number;
    capacity: number;
    speed: number;
    home: Vec2;
    requirement: { stat: RequirementStat; target: number };
  }
> = {
  autoCollector: {
    cost: 120,
    wagePerMinute: 3,
    capacity: 2,
    speed: 2.6,
    home: { x: 3.2, z: 0.2 },
    requirement: { stat: 'eggsCollected', target: 12 },
  },
  autoCook: {
    cost: 300,
    wagePerMinute: 4,
    capacity: 2,
    speed: 2.6,
    home: { x: STATION_POINTS.kitchen.x, z: STATION_POINTS.kitchen.z },
    requirement: { stat: 'eggsCooked', target: 6 },
  },
  marketRunner: {
    cost: 600,
    wagePerMinute: 3,
    capacity: 2,
    speed: 2.8,
    home: { x: STATION_POINTS.market.x, z: STATION_POINTS.market.z },
    requirement: { stat: 'eggsSold', target: 20 },
  },
};

export interface DerivedStats {
  capacity: number;
  moveSpeed: number;
  coopLayInterval: number;
  coopCapacity: number;
  henCapacity: number;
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
  cookDuration: number;
  purchaseBankRate: number;
}

function roundPrice(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const definition = UPGRADE_DEFINITIONS[id];
  return Math.round(
    definition.baseCost * definition.costGrowth ** (currentLevel - 1),
  );
}

export function getDerivedStats(upgrades: UpgradeLevels): DerivedStats {
  const { coop, worker, market, kitchen, queue } = upgrades;

  return {
    capacity: 4 + 2 * (worker - 1),
    moveSpeed: 3.6 + 0.5 * (worker - 1),
    coopLayInterval: 5 / (1 + 0.2 * (coop - 1)),
    coopCapacity: 4 + 2 * (coop - 1),
    henCapacity: 3 + (coop - 1),
    rawPrice: roundPrice(RAW_EGG_PRICE + 0.25 * (market - 1)),
    cookedPrice: roundPrice(
      COOKED_EGG_PRICE + 0.5 * (market - 1) + 0.75 * (kitchen - 1),
    ),
    customerDemand: 3 + 2 * (market - 1),
    customerPatience: 18 + 3 * (queue - 1),
    customerSpawnMin: Math.max(1.5, 4 - 0.45 * (queue - 1)),
    customerSpawnMax: Math.max(3, 8 - 0.8 * (queue - 1)),
    queueCapacity: 2 + queue,
    queueStandCapacity: 4 + 2 * (queue - 1),
    starChance: 0.18 + 0.02 * (queue - 1),
    kitchenRawCapacity: 5 + 2 * (kitchen - 1),
    kitchenCookedCapacity: 4 + 2 * (kitchen - 1),
    cookDuration: Math.max(0.7, 3 - 0.4 * (kitchen - 1)),
    purchaseBankRate:
      PURCHASE_BANK_BASE_RATE +
      PURCHASE_BANK_RATE_PER_WORKER_LEVEL * (worker - 1),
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
