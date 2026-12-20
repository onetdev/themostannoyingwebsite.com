import {
  TILE_SIZE,
  type TilePoint,
  type TileRect,
  tileCenter,
  tileCenterX,
  tileCenterZ,
  tileRectCenter,
  tileRectToWorld,
} from './grid';
import {
  AUTO_COLLECTOR_HOME_TILE,
  AUTO_TRASH_HOME_TILE,
  BARN_POINT_TILE,
  BARN_SILO_POINT_TILE,
  COOP_TILE_RECTS,
  CORN_CLUMP_TILE_COLS,
  CORN_CLUMP_TILE_ROWS,
  CORN_FIELD_ACTION_TILE,
  DAIRY_GATE_TILE,
  FARM_TILE_BOUNDS,
  GATE_GAP_TILES,
  HARVESTER_HOME_TILE,
  KITCHEN_POINT_TILE,
  LAMP_TILE_POSTS,
  PAD_TILES,
  STAND_POINT_TILE,
  TILE_PLACEMENTS,
  TRASH_POINT_TILE,
  WORKER_START_TILE,
} from './tile-map';
import type {
  GameState,
  GameStats,
  LoanMilestoneId,
  LoanOfferId,
  UpgradeLevels,
  Vec2,
} from './types';

export const EGG_TOWER_SAVE_VERSION = 2 as const;
// Starting wallet: covers the barn plot and the early upgrades so a debt-free
// farm can keep the corn → feed → egg loop running without a loan.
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
export const NEW_UPGRADE_MAX_LEVEL = 3;
export const COLD_CELLAR_ROT_REDUCTION_PER_LEVEL = 0.15;
export const GUARD_DOG_INTERVAL_MULTIPLIER_PER_LEVEL = 1.25;
export const GUARD_DOG_PROTECTED_HENS_PER_LEVEL = 1;
export const MARKETING_STAR_CHANCE_PER_LEVEL = 0.04;
export const MARKETING_ORDER_BONUS_PER_LEVEL = 1;
export const BAKERY_SPEED_PER_LEVEL = 0.3;
export const BAKERY_BATCH_PER_LEVEL = 1;
export const DAIRY_SPEED_PER_LEVEL = 0.3;
export const DAIRY_BATCH_PER_LEVEL = 1;
// Corn loop tuning.
export const CORN_CLUMP_REGROW_SECONDS = 35;
export const CORN_PER_CUT = 2;
/** Seconds of standing near a mature clump to hand-pick one cob without a scythe. */
export const CORN_HAND_PICK_SECONDS = 2.5;
export const CORN_HAND_PICK_YIELD = 1;
/** Extra corn yielded per Irrigation level beyond the first. */
export const CORN_YIELD_PER_IRRIGATION_LEVEL = 1;
/** Fraction of regrow time shaved off per Irrigation level beyond the first. */
export const CORN_REGROW_PER_IRRIGATION_LEVEL = 0.15;
/** Fraction of the hand-pick hold time shaved off per Irrigation level. */
export const HAND_PICK_SPEED_PER_IRRIGATION_LEVEL = 0.2;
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

export interface WorldRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Converts a tile rectangle to its world-space axis-aligned bounds. */
export function tileRectWorld(rect: TileRect): WorldRect {
  return tileRectToWorld(rect);
}

function tileRectCenterWorld(rect: TileRect): Vec2 {
  return tileRectCenter(rect);
}

function pointAtTile(point: TilePoint): Vec2 {
  return tileCenter(point.tx, point.tz);
}

const COOP_RECTS = COOP_TILE_RECTS;
const COOP_WORLD_RECTS = COOP_RECTS.map((rect) => tileRectWorld(rect));
const BARN_RECT = tileRectWorld(TILE_PLACEMENTS.barn);
const SILO_RECT = tileRectWorld(TILE_PLACEMENTS.silo);
const BAKERY_RECT = tileRectWorld(TILE_PLACEMENTS.bakery);
const DAIRY_RECT = tileRectWorld(TILE_PLACEMENTS.dairy);
const POND_RECT = tileRectWorld(TILE_PLACEMENTS.pond);
const STAND_RECT = tileRectWorld(TILE_PLACEMENTS.stand);
const TRASH_RECT = tileRectWorld(TILE_PLACEMENTS.trash);
const DATA_CENTER_RECT = tileRectWorld(TILE_PLACEMENTS.datacenter);
const TRUCK_PARKED_RECT = tileRectWorld(TILE_PLACEMENTS.truckParked);
const TRUCK_LANE_RECT = tileRectWorld(TILE_PLACEMENTS.truckLane);

/** World-space center of a coop's 4×4 yard (the yard is symmetric around it). */
function coopYardCenter(index: number): Vec2 {
  const rect = COOP_WORLD_RECTS[index];
  if (!rect) {
    return { x: 0, z: 0 };
  }
  return {
    x: (rect.minX + rect.maxX) / 2,
    z: (rect.minZ + rect.maxZ) / 2,
  };
}

/**
 * Open front strip of each coop's 4×4 fenced yard where chickens wander.
 * Local coordinates are relative to the yard center; the coop house occupies
 * the back of the yard as in the fenced model.
 */
export const COOP_YARD_ROAM = {
  minX: -1.6,
  maxX: 1.6,
  minZ: 0.3,
  maxZ: 1.75,
} as const;
// The fenced coop yard is exactly 4×4 tiles centered on the coop position.
export const COOP_YARD_X = 2;
export const COOP_YARD_Z = 2;

// Standing on a purchase pad (plot outline or station pad) moves wallet money
// into that purchase's bank at this dollar-per-second rate.
export const COOP_PLOT_HALF_WIDTH = 2;
export const COOP_PLOT_HALF_DEPTH = 2;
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
export const SPINE_X = tileCenterX(0);

export const FARM_BOUNDS = {
  minX: FARM_TILE_BOUNDS.minTX * TILE_SIZE,
  maxX: FARM_TILE_BOUNDS.maxTX * TILE_SIZE,
  minZ: FARM_TILE_BOUNDS.minTZ * TILE_SIZE,
  maxZ: FARM_TILE_BOUNDS.maxTZ * TILE_SIZE,
} as const;

export const FARM_LAYOUT = {
  workerStart: pointAtTile(WORKER_START_TILE),
  coops: COOP_RECTS.map((_rect, index) => ({
    id: `coop-${index + 1}`,
    ...coopYardCenter(index),
  })),
  kitchen: tileRectCenterWorld(TILE_PLACEMENTS.barn),
  market: tileRectCenterWorld(TILE_PLACEMENTS.stand),
  pond: {
    ...tileRectCenterWorld(TILE_PLACEMENTS.pond),
    width: POND_RECT.maxX - POND_RECT.minX,
    depth: POND_RECT.maxZ - POND_RECT.minZ,
    minX: POND_RECT.minX,
    maxX: POND_RECT.maxX,
    minZ: POND_RECT.minZ,
    maxZ: POND_RECT.maxZ,
  },
  gate: {
    x:
      (TILE_PLACEMENTS.truckLane.tx + TILE_PLACEMENTS.truckLane.tw / 2) *
      TILE_SIZE,
    z: FARM_TILE_BOUNDS.maxTZ * TILE_SIZE,
    width: GATE_GAP_TILES.halfWidth * 2,
  },
  cornfield: {
    minZ: tileCenterZ(CORN_CLUMP_TILE_ROWS[0] ?? -12) - TILE_SIZE * 16,
    maxZ:
      tileCenterZ(
        CORN_CLUMP_TILE_ROWS[CORN_CLUMP_TILE_ROWS.length - 1] ?? -11,
      ) + 0.5,
  },
  silo: tileRectCenterWorld(TILE_PLACEMENTS.silo),
  dairy: tileRectCenterWorld(TILE_PLACEMENTS.dairy),
  bakery: tileRectCenterWorld(TILE_PLACEMENTS.bakery),
  skyscraper: tileRectCenterWorld(TILE_PLACEMENTS.datacenter),
  trash: tileRectCenterWorld(TILE_PLACEMENTS.trash),
} as const;

export const COOP_WORLD_BOUNDS: readonly WorldRect[] = COOP_WORLD_RECTS;
export const BARN_WORLD_BOUNDS: WorldRect = BARN_RECT;
export const SILO_WORLD_BOUNDS: WorldRect = SILO_RECT;
export const BAKERY_WORLD_BOUNDS: WorldRect = BAKERY_RECT;
export const DAIRY_WORLD_BOUNDS: WorldRect = DAIRY_RECT;
export const POND_WORLD_BOUNDS: WorldRect = POND_RECT;
export const STAND_WORLD_BOUNDS: WorldRect = STAND_RECT;
export const TRASH_WORLD_BOUNDS: WorldRect = TRASH_RECT;
export const DATA_CENTER_WORLD_BOUNDS: WorldRect = DATA_CENTER_RECT;
export const TRUCK_PARKED_WORLD_BOUNDS: WorldRect = TRUCK_PARKED_RECT;
export const TRUCK_LANE_WORLD_BOUNDS: WorldRect = TRUCK_LANE_RECT;

export const QUEUE_SLOTS: readonly Vec2[] = Array.from(
  { length: 7 },
  (_, index) => ({
    x: FARM_LAYOUT.market.x - index * TILE_SIZE,
    z: tileCenterZ(FARM_TILE_BOUNDS.maxTZ),
  }),
);

// The single sales stand serves the queue; the old queue drop-off was merged
// into it, so the stand sits right behind the front customer.
export const QUEUE_STAND: Vec2 = {
  x: FARM_LAYOUT.market.x,
  z: FARM_LAYOUT.market.z,
};
export const CUSTOMER_SPAWN: Vec2 = {
  x: FARM_BOUNDS.minX - 2,
  z: tileCenterZ(FARM_TILE_BOUNDS.maxTZ),
};
export const CUSTOMER_EXIT: Vec2 = {
  x: FARM_BOUNDS.maxX + 2,
  z: tileCenterZ(FARM_TILE_BOUNDS.maxTZ),
};
export const QUEUE_FRONT_FACING = Math.PI;

export function getQueueSlot(index: number): Vec2 {
  const safeIndex = Math.min(Math.max(index, 0), QUEUE_SLOTS.length - 1);
  return QUEUE_SLOTS[safeIndex] ?? QUEUE_SLOTS[0] ?? { x: 0, z: 6.5 };
}

export const INTERACTION_RADIUS = {
  coop: 1.9,
  kitchen: 2.8,
  market: 2.2,
} as const;

/** Exact tile center of a purchase pad station, or null if unknown. */
export function getPadTile(stationId: string): TilePoint | null {
  return PAD_TILES[stationId] ?? null;
}

export const STATION_POINTS = {
  kitchen: pointAtTile(KITCHEN_POINT_TILE),
  stand: pointAtTile(STAND_POINT_TILE),
} as const;

export function getTrashPoint(): Vec2 {
  return pointAtTile(TRASH_POINT_TILE);
}

export function getCoopFrontPoint(coop: { x: number; z: number }): Vec2 {
  const rect = COOP_WORLD_BOUNDS.find(
    (candidate) =>
      coop.x >= candidate.minX &&
      coop.x <= candidate.maxX &&
      coop.z >= candidate.minZ &&
      coop.z <= candidate.maxZ,
  );
  if (!rect) {
    return { x: coop.x, z: coop.z + COOP_PLOT_HALF_DEPTH + 0.5 };
  }
  return { x: coop.x, z: rect.maxZ + 0.5 };
}

export function getBarnSiloPoint(): Vec2 {
  return pointAtTile(BARN_SILO_POINT_TILE);
}

export function getDairyGatePoint(): Vec2 {
  return pointAtTile(DAIRY_GATE_TILE);
}

export function getCornFieldActionPoint(): Vec2 {
  return pointAtTile(CORN_FIELD_ACTION_TILE);
}

export function getBarnPoint(): Vec2 {
  return pointAtTile(BARN_POINT_TILE);
}

export const UPGRADE_ORDER = [
  'worker',
  'market',
  'kitchen',
  'queue',
  'coldCellar',
  'irrigation',
  'guardDog',
  'marketing',
  'bakery',
  'dairy',
] as const;
export type UpgradeId = (typeof UPGRADE_ORDER)[number];

export const UPGRADE_DEFINITIONS: Record<
  UpgradeId,
  {
    baseCost: number;
    costGrowth: number;
    maxLevel: number;
    requiresBarn?: boolean;
    requiresBuilding?: 'bakery' | 'dairy';
  }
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
  coldCellar: {
    baseCost: 70,
    costGrowth: 1.65,
    maxLevel: NEW_UPGRADE_MAX_LEVEL,
  },
  irrigation: {
    baseCost: 60,
    costGrowth: 1.6,
    maxLevel: NEW_UPGRADE_MAX_LEVEL,
  },
  guardDog: {
    baseCost: 80,
    costGrowth: 1.6,
    maxLevel: NEW_UPGRADE_MAX_LEVEL,
  },
  marketing: {
    baseCost: 90,
    costGrowth: 1.65,
    maxLevel: NEW_UPGRADE_MAX_LEVEL,
    requiresBarn: true,
  },
  bakery: {
    baseCost: 110,
    costGrowth: 1.7,
    maxLevel: NEW_UPGRADE_MAX_LEVEL,
    requiresBarn: true,
    requiresBuilding: 'bakery',
  },
  dairy: {
    baseCost: 120,
    costGrowth: 1.7,
    maxLevel: NEW_UPGRADE_MAX_LEVEL,
    requiresBarn: true,
    requiresBuilding: 'dairy',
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
}[] = LAMP_TILE_POSTS.map((post) => ({
  x: tileCenterX(post.tx),
  z: tileCenterZ(post.tz),
  rotationY: post.rotationY,
}));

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
/** Hens a coop keeps safe from weasels at baseline (weasels never eat the last two). */
export const WEASEL_BASE_PROTECTED_HENS = 2;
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
/** Tiles of the truck footprint when parked/loading (2 wide × 3 long). */
export const PICKUP_TRUCK_FOOTPRINT_TILES = {
  tx: TILE_PLACEMENTS.truckParked.tx,
  tz: TILE_PLACEMENTS.truckParked.tz,
  tw: TILE_PLACEMENTS.truckParked.tw,
  td: TILE_PLACEMENTS.truckParked.td,
} as const satisfies TileRect;
/** 2-tile-wide lane running from the parking spot through the gate. */
export const PICKUP_TRUCK_LANE_TILES = TILE_PLACEMENTS.truckLane;
export const PICKUP_TRUCK_ARRIVAL_POINT: Vec2 = tileRectCenterWorld(
  TILE_PLACEMENTS.truckParked,
);
/** Parked heading (radians): the cab faces the road to the south (+Z). */
export const PICKUP_TRUCK_PARKED_FACING = 0;
export const PICKUP_TRUCK_GATE_Z = tileCenterZ(FARM_TILE_BOUNDS.maxTZ);
export const PICKUP_TRUCK_OFFSCREEN: Vec2 = {
  x: PICKUP_TRUCK_ARRIVAL_POINT.x,
  z: PICKUP_TRUCK_GATE_Z + 14,
};
export const PICKUP_TRUCK_DEPARTURE_POINT: Vec2 = { ...PICKUP_TRUCK_OFFSCREEN };

export const AUTOMATION_ORDER = [
  'autoCollector',
  'autoCook',
  'marketRunner',
  'autoTrash',
  'farmhand',
  'harvester',
] as const;
export type AutomationId = (typeof AUTOMATION_ORDER)[number];

type RequirementStat =
  'eggsCollected' | 'eggsCooked' | 'eggsSold' | 'eggsLaid' | 'cornHarvested';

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
    home: pointAtTile(AUTO_COLLECTOR_HOME_TILE),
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
    home: pointAtTile(AUTO_TRASH_HOME_TILE),
    requirement: { stat: 'eggsLaid', target: 20 },
  },
  farmhand: {
    cost: 200,
    wagePerMinute: 3,
    home: { x: getCornFieldActionPoint().x, z: getCornFieldActionPoint().z },
    requirement: { stat: 'eggsCollected', target: 6 },
  },
  harvester: {
    cost: 320,
    wagePerMinute: 4,
    home: pointAtTile(HARVESTER_HOME_TILE),
    requirement: { stat: 'cornHarvested', target: 12 },
  },
};

/** Extra carrying capacity a harvester gets on top of the shared crew size. */
export const HARVESTER_BONUS_CAPACITY = 8;
/** Extra movement speed multiplier for the harvester. */
export const HARVESTER_SPEED_MULTIPLIER = 1.15;
/** Order the staff drawer, progress stats and achievements list helpers in. */
export const FULL_CREW_ORDER = [
  'autoCollector',
  'autoCook',
  'marketRunner',
  'autoTrash',
  'farmhand',
] as const;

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
