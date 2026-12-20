import type {
  GameState,
  GameStats,
  LoanMilestoneId,
  LoanOfferId,
  UpgradeLevels,
  Vec2,
} from './types';

export const EGG_TOWER_SAVE_VERSION = 2 as const;
// Starting wallet: exactly enough for the barn plot, scythe and silo so a
// debt-free farm can start the corn -> feed -> egg loop without a loan.
export const STARTER_CASH = 50;
// Barn plot + optional buildings (prices set the early-to-mid game curve).
export const BARN_PLOT_COST = 25;
export const SILO_BASE_COST = 15;
export const SILO_COST_GROWTH = 1.8;
export const SILO_BASE_CAPACITY = 12;
export const SILO_CAPACITY_PER_LEVEL = 12;
export const SILO_MAX_LEVEL = 3;
export const SCYTHE_COST = 10;
export const BAKERY_COST = 220;
export const DAIRY_COST = 260;
export const DAIRY_BASE_CAPACITY = 8;
export const DAIRY_CAPACITY_PER_LEVEL = 4;
export const DAIRY_MAX_LEVEL = 3;
export const DAIRY_FILL_INTERVAL = 4;
// Corn loop tuning.
export const CORN_CLUMP_REGROW_SECONDS = 35;
export const CORN_PER_CUT = 2;
export const CORN_FEED_PER_HEN_PER_SECOND = 1 / 30;
export const CORNBREAD_PRICE = 9;
export const CHEESE_PRICE = 11;
export const BUTTER_PRICE = 8;
export const KITCHEN_BASE_MILL_DURATION = 2.2;
export const KITCHEN_BASE_BAKE_DURATION = 3.2;
export const KITCHEN_BASE_CHURN_DURATION = 2.8;
export const DAIRY_PRODUCT_CAPACITY = 10;
export const CORNMEAL_CAPACITY = 8;
export const CORNBREAD_CAPACITY = 8;
export const BARN_FEED_RADIUS = 2.1;
export const EGG_TOWER_SAVE_KEY = 'egg-tower-save-v2';
export const EGG_TOWER_MAX_UPGRADE_LEVEL = 5;
export const KITCHEN_MAX_LEVEL = 3;
export const COOP_UPGRADE_MAX_LEVEL = 3;
export const CUSTOMER_COLOR_COUNT = 4;
export const MAX_STEP_SECONDS = 0.1;
export const STAR_BONUS_MULTIPLIER = 2;
export const CUSTOMER_WALK_SPEED = 2.4;
export const CUSTOMER_ARRIVE_DISTANCE = 0.08;

// One real-world minute is compressed into one in-game day.
export const DAY_SECONDS = 60;

export interface LoanOffer {
  id: LoanOfferId;
  principal: number;
  garnishRate: number;
  milestones: readonly { id: LoanMilestoneId; threshold: number }[];
}

/**
 * Optional loans the player can take from the Loan drawer. Up to three loans
 * can be stacked per run; every unpaid loan takes its garnish from each sale.
 */
export const LOAN_OFFERS: Record<LoanOfferId, LoanOffer> = {
  small: {
    id: 'small',
    principal: 1_000,
    garnishRate: 0.15,
    milestones: [
      { id: 'coopYard', threshold: 250 },
      { id: 'pond', threshold: 500 },
      { id: 'barn', threshold: 750 },
      { id: 'land', threshold: 1_000 },
    ],
  },
  medium: {
    id: 'medium',
    principal: 3_000,
    garnishRate: 0.25,
    milestones: [
      { id: 'coopYard', threshold: 600 },
      { id: 'pond', threshold: 1_200 },
      { id: 'barn', threshold: 2_100 },
      { id: 'land', threshold: 3_000 },
    ],
  },
  large: {
    id: 'large',
    principal: 7_000,
    garnishRate: 0.3,
    milestones: [
      { id: 'coopYard', threshold: 1_500 },
      { id: 'pond', threshold: 3_000 },
      { id: 'barn', threshold: 5_000 },
      { id: 'land', threshold: 7_000 },
    ],
  },
};

export const LOAN_OFFER_ORDER: readonly LoanOfferId[] = [
  'small',
  'medium',
  'large',
];

export const MAX_LOANS = LOAN_OFFER_ORDER.length;

// Eggs spoil after this many seconds on a coop, kitchen, stand or in a carry
// (one game day is 60 seconds, so eggs rot after roughly two days).
export const EGG_ROT_SECONDS = 120;

// Walking this close to the trash bin discards carried and nearby rotten eggs.
export const TRASH_INTERACTION_RADIUS = 2.2;

export const RAW_EGG_PRICE = 3;
export const RAW_EGG_PRICE_PER_MARKET = 1.5;
export const COOKED_EGG_PRICE = 7;
export const COOKED_EGG_PRICE_PER_MARKET = 2;
export const COOKED_EGG_PRICE_PER_KITCHEN = 4;
export const HEN_COST = 15;
export const FEED_COST_PER_HEN_PER_MINUTE = 0.15;
export const COOP_LAY_BASE_INTERVAL = 3.2;
export const COOP_BASE_CAPACITY = 4;
export const COOP_CAPACITY_PER_LEVEL = 4;
export const HEN_BASE_CAPACITY = 3;
export const HEN_CAPACITY_PER_LEVEL = 2;
export const COOP_QUOTA_BASE_COST = 40;
export const COOP_QUOTA_COST_GROWTH = 1.8;
export const COOP_STORAGE_BASE_COST = 35;
export const COOP_STORAGE_COST_GROWTH = 1.8;

export const EMPLOYEE_BASE_CAPACITY = 4;
export const EMPLOYEE_CAPACITY_PER_WORKER_LEVEL = 2;
export const EMPLOYEE_BASE_SPEED = 3.4;
export const EMPLOYEE_SPEED_PER_WORKER_LEVEL = 0.4;

export const KITCHEN_BASE_BATCH = 1;
export const KITCHEN_BATCH_PER_LEVEL = 4;
export const KITCHEN_BASE_COOK_DURATION = 2.5;
export const KITCHEN_COOK_DURATION_PER_LEVEL = 0.7;
export const KITCHEN_BASE_RAW_CAPACITY = 8;
export const KITCHEN_CAPACITY_PER_LEVEL = 8;

export const SKYSCRAPER_MAX_LEVEL = 5;
export const SKYSCRAPER_BASE_COST = 3_000;
export const SKYSCRAPER_COST_GROWTH = 2;

/** Open yard ground where chickens wander (local x/z around the coop). */
export const COOP_YARD_ROAM = {
  minX: -1.5,
  maxX: 1.5,
  minZ: 0.3,
  maxZ: 1.35,
} as const;
export const COOP_YARD_X = 1.75;
export const COOP_YARD_Z = 1.55;

// Standing on a purchase pad (plot outline or station pad) moves wallet money
// into that purchase's bank at this dollar-per-second rate.
export const COOP_PLOT_HALF_WIDTH = 1.85;
export const COOP_PLOT_HALF_DEPTH = 1.65;
export const PURCHASE_BANK_BASE_RATE = 12;
export const PURCHASE_BANK_RATE_PER_WORKER_LEVEL = 3;
export const PURCHASE_DWELL_SECONDS = 0.666;
// Standing on an active pad ramps the top-up rate over time; the ramp now
// reaches its cap much sooner so upgrades feel snappier.
export const PURCHASE_BANK_RAMP_PER_SECOND = 0.25;
export const PURCHASE_BANK_RAMP_MAX_MULTIPLIER = 2.5;
// Any purchase with enough wallet cash completes within this many seconds of
// standing on its pad (including the dwell delay).
export const PURCHASE_MAX_COMPLETE_SECONDS = 3;

export function getPurchaseBankRampMultiplier(activeSeconds: number): number {
  const safeSeconds = Math.max(0, activeSeconds);
  return Math.min(
    PURCHASE_BANK_RAMP_MAX_MULTIPLIER,
    1 + safeSeconds * PURCHASE_BANK_RAMP_PER_SECOND,
  );
}

// Employees skirt the farm buildings along a central north-south spine.
export const SPINE_X = 0.6;

export const FARM_BOUNDS = {
  minX: -11.0,
  maxX: 11.0,
  minZ: -11.4,
  maxZ: 5.4,
} as const;

export const FARM_LAYOUT = {
  workerStart: { x: 0.2, z: 0.6 },
  coops: [
    { id: 'coop-1', x: 3.7, z: -8.4 },
    { id: 'coop-2', x: 9.2, z: -8.4 },
    { id: 'coop-3', x: 3.7, z: -3.4 },
  ],
  kitchen: { x: -8.2, z: -2.6 },
  market: { x: -3.4, z: 5.35 },
  pond: { x: 8.2, z: 1.5, width: 4.4, depth: 2.2 },
  gate: { x: 3.6, z: 6.0, width: 2 },
  cornfield: { minZ: -28.0, maxZ: -11.2 },
  silo: { x: -2.0, z: -5.6 },
  dairy: { x: -7.4, z: 2.6 },
  bakery: { x: 10.2, z: -3.4 },
  skyscraper: { x: -6.2, z: -7.7 },
  trash: { x: -5.0, z: -0.9 },
} as const;

export const QUEUE_SLOTS: readonly Vec2[] = Array.from(
  { length: 7 },
  (_, index) => ({
    x: FARM_LAYOUT.market.x - index * 1.0,
    z: 7.4,
  }),
);

// The single sales stand serves the queue; the old queue drop-off was merged
// into it, so the stand sits right behind the front customer.
export const QUEUE_STAND: Vec2 = {
  x: FARM_LAYOUT.market.x,
  z: FARM_LAYOUT.market.z,
};
export const CUSTOMER_SPAWN: Vec2 = { x: -13.6, z: 7.4 };
export const CUSTOMER_EXIT: Vec2 = { x: 13.6, z: 7.4 };
export const QUEUE_FRONT_FACING = Math.PI;

export function getQueueSlot(index: number): Vec2 {
  const safeIndex = Math.min(Math.max(index, 0), QUEUE_SLOTS.length - 1);
  return QUEUE_SLOTS[safeIndex] ?? QUEUE_SLOTS[0] ?? { x: -3.4, z: 7.4 };
}

export const INTERACTION_RADIUS = {
  coop: 1.9,
  kitchen: 2.8,
  market: 2.2,
} as const;

export const STATION_POINTS = {
  kitchen: { x: FARM_LAYOUT.kitchen.x + 2.15, z: FARM_LAYOUT.kitchen.z + 0.25 },
  stand: { x: QUEUE_STAND.x, z: QUEUE_STAND.z - 1.35 },
} as const;

export function getTrashPoint(): Vec2 {
  return { x: FARM_LAYOUT.trash.x, z: FARM_LAYOUT.trash.z + 0.9 };
}

export function getCoopFrontPoint(coop: { x: number; z: number }): Vec2 {
  return { x: coop.x, z: coop.z + COOP_PLOT_HALF_DEPTH + 0.5 };
}

export function getBarnSiloPoint(): Vec2 {
  return { x: FARM_LAYOUT.silo.x + 0.2, z: FARM_LAYOUT.silo.z + 1.4 };
}

export function getDairyGatePoint(): Vec2 {
  return { x: FARM_LAYOUT.dairy.x + 0.4, z: FARM_LAYOUT.dairy.z + 1.9 };
}

export function getCornFieldActionPoint(): Vec2 {
  return { x: 0.6, z: -10.85 };
}

export function getBarnPoint(): Vec2 {
  return { x: FARM_LAYOUT.kitchen.x + 2.3, z: FARM_LAYOUT.kitchen.z + 0.25 };
}

export const UPGRADE_ORDER = ['worker', 'market', 'kitchen', 'queue'] as const;
export type UpgradeId = (typeof UPGRADE_ORDER)[number];

export const UPGRADE_DEFINITIONS: Record<
  UpgradeId,
  { baseCost: number; costGrowth: number; maxLevel: number }
> = {
  worker: {
    baseCost: 30,
    costGrowth: 1.5,
    maxLevel: EGG_TOWER_MAX_UPGRADE_LEVEL,
  },
  market: {
    baseCost: 60,
    costGrowth: 1.5,
    maxLevel: EGG_TOWER_MAX_UPGRADE_LEVEL,
  },
  kitchen: { baseCost: 55, costGrowth: 1.9, maxLevel: KITCHEN_MAX_LEVEL },
  queue: {
    baseCost: 40,
    costGrowth: 1.5,
    maxLevel: EGG_TOWER_MAX_UPGRADE_LEVEL,
  },
};

export function getUpgradeMaxLevel(id: UpgradeId): number {
  return UPGRADE_DEFINITIONS[id].maxLevel;
}

/** Street lamp posts around the farm yard (all light up at night). */
export const LAMP_POSTS: readonly {
  x: number;
  z: number;
  rotationY: number;
}[] = [
  // Gate approach, front walkway and yard edges.
  { x: 1.4, z: 5.15, rotationY: 0 },
  { x: 5.8, z: 5.15, rotationY: Math.PI },
  { x: -1.1, z: 3.6, rotationY: 0 },
  { x: 7.0, z: -4.3, rotationY: Math.PI / 2 },
  { x: -4.8, z: 2.0, rotationY: 0 },
  { x: 10.4, z: 1.5, rotationY: -Math.PI / 2 },
  { x: -0.9, z: -8.6, rotationY: Math.PI },
  { x: 6.0, z: -10.2, rotationY: 0 },
];

// Plot 1 is the starting coop; plots 2-3 are bought one at a time.
export const COOP_PLOT_COSTS: readonly number[] = [0, 200, 600];

export function getCoopPlotCost(index: number): number | null {
  return COOP_PLOT_COSTS[index] ?? null;
}

// Weasels occasionally burrow up under a hen at night, drag it underground and
// slip back into their hole.
export const WEASEL_FIRST_INTERVAL = 30;
export const WEASEL_MIN_INTERVAL = 25;
export const WEASEL_MAX_INTERVAL = 50;
export const WEASEL_MAX_ACTIVE = 2;
/** Legacy overground chase speed kept for old saves that still walk. */
export const WEASEL_SPEED = 4.2;
export const WEASEL_FLEE_SPEED = 5.4;
/** Seconds the hole opens and the weasel climbs out. */
export const WEASEL_DIG_SECONDS = 1.1;
/** Seconds the weasel grabs the hen and pulls it down into the hole. */
export const WEASEL_GRAB_SECONDS = 0.9;
/** Seconds the weasel ducks back down and the hole closes. */
export const WEASEL_RETREAT_SECONDS = 0.8;

// Pickup truck: an off-schedule buyer that parks inside the gate and hauls
// large loads for a much lower per-egg price than walk-up customers.
export const PICKUP_TRUCK_CAPACITY = 40;
export const PICKUP_TRUCK_FIRST_DELAY = 10;
export const PICKUP_TRUCK_ARRIVAL_INTERVAL_MIN = 55;
export const PICKUP_TRUCK_ARRIVAL_INTERVAL_MAX = 80;
/** Seconds after the truck parks before the worker can start loading. */
export const PICKUP_TRUCK_PARK_SECONDS = 1.2;
/** Patience window once loading starts before it drives off with a partial load. */
export const PICKUP_TRUCK_MAX_WAIT_SECONDS = 45;
/** Per-egg base payout; each upgrade level of the truck improves it. */
export const PICKUP_TRUCK_RAW_PRICE = 1.1;
export const PICKUP_TRUCK_COOKED_PRICE = 1.7;
export const PICKUP_TRUCK_COOKED_PER_KITCHEN = 0.15;
export const PICKUP_TRUCK_PRICE_PER_MARKET = 0.1;
export const PICKUP_TRUCK_LOAD_RADIUS = 2.3;
export const PICKUP_TRUCK_LOAD_PER_SECOND = 6;
export const PICKUP_TRUCK_DRIVE_SPEED = 5.2;
// The truck approaches from the customer road, drives in through the south
// gate (z = 6.0) and parks just inside the yard by the gate. It leaves back
// out through the gate once the bed is full.
export const PICKUP_TRUCK_ARRIVAL_POINT: Vec2 = { x: 3.6, z: 4.7 };
export const PICKUP_TRUCK_OFFSCREEN: Vec2 = { x: 3.6, z: 17.5 };
export const PICKUP_TRUCK_DEPARTURE_POINT: Vec2 = { x: 3.6, z: 17.5 };
export const PICKUP_TRUCK_GATE_Z = 6.0;

export const AUTOMATION_ORDER = [
  'autoCollector',
  'autoCook',
  'marketRunner',
  'autoTrash',
  'farmhand',
] as const;
export type AutomationId = (typeof AUTOMATION_ORDER)[number];

type RequirementStat = 'eggsCollected' | 'eggsCooked' | 'eggsSold' | 'eggsLaid';

export const AUTOMATION_DEFINITIONS: Record<
  AutomationId,
  {
    cost: number;
    wagePerMinute: number;
    home: Vec2;
    requirement: { stat: RequirementStat; target: number };
  }
> = {
  autoCollector: {
    cost: 80,
    wagePerMinute: 3,
    home: { x: 2.0, z: -1.15 },
    requirement: { stat: 'eggsCollected', target: 8 },
  },
  autoCook: {
    cost: 150,
    wagePerMinute: 4,
    home: { x: STATION_POINTS.kitchen.x, z: STATION_POINTS.kitchen.z },
    requirement: { stat: 'eggsCooked', target: 6 },
  },
  marketRunner: {
    cost: 250,
    wagePerMinute: 3,
    home: { x: STATION_POINTS.kitchen.x, z: STATION_POINTS.kitchen.z },
    requirement: { stat: 'eggsCooked', target: 10 },
  },
  autoTrash: {
    cost: 180,
    wagePerMinute: 3,
    home: { x: FARM_LAYOUT.trash.x + 1.4, z: FARM_LAYOUT.trash.z + 0.9 },
    requirement: { stat: 'eggsLaid', target: 20 },
  },
  farmhand: {
    cost: 200,
    wagePerMinute: 3,
    home: { x: getCornFieldActionPoint().x, z: getCornFieldActionPoint().z },
    requirement: { stat: 'eggsCollected', target: 6 },
  },
};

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

export function getSkyscraperCost(level: number): number {
  return Math.round(
    SKYSCRAPER_BASE_COST * SKYSCRAPER_COST_GROWTH ** Math.max(0, level - 1),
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
  return { x: FARM_LAYOUT.dairy.x + 1.0, z: FARM_LAYOUT.dairy.z + 2.0 };
}

export function getSiloPadPosition(): Vec2 {
  return { x: FARM_LAYOUT.silo.x + 1.6, z: FARM_LAYOUT.silo.z + 1.4 };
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

/** Harvestable corn clumps along the northern field edge (reachable). */
export function getCornClumpPositions(): Vec2[] {
  const positions: Vec2[] = [];
  const cols = 13;
  const rows = [-11.1, -10.65];
  const minX = -9.6;
  const maxX = 9.6;
  rows.forEach((z, row) => {
    for (let col = 0; col < cols; col += 1) {
      positions.push({
        x:
          minX +
          ((maxX - minX) * col) / (cols - 1) +
          (row % 2 === 0 ? 0.15 : -0.15),
        z,
      });
    }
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
  const { worker, market, kitchen, queue } = upgrades;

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
    starChance: 0.18 + 0.02 * (queue - 1),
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
      (1 + KITCHEN_COOK_DURATION_PER_LEVEL * (kitchen - 1)),
    churnDuration:
      KITCHEN_BASE_CHURN_DURATION /
      (1 + KITCHEN_COOK_DURATION_PER_LEVEL * (kitchen - 1)),
    siloCapacity: getSiloCapacity(1),
    dairyCapacity: getDairyCapacity(1),
    cornbreadPrice: roundPrice(CORNBREAD_PRICE + 2 * (market - 1)),
    cheesePrice: roundPrice(CHEESE_PRICE + 2.5 * (market - 1)),
    butterPrice: roundPrice(BUTTER_PRICE + 2 * (market - 1)),
  };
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

export function distanceBetween(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
