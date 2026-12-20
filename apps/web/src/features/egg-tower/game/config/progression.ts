import { tileCenterX, tileCenterZ, tileRectCenter } from '../layout/grid';
import {
  AUTO_COLLECTOR_HOME_TILE,
  AUTO_TRASH_HOME_TILE,
  FARM_TILE_BOUNDS,
  HARVESTER_HOME_TILE,
  LAMP_TILE_POSTS,
  TILE_PLACEMENTS,
} from '../layout/tile-map';
import type { AutomationState, UpgradeLevels, Vec2 } from '../types';
import {
  EGG_TOWER_MAX_UPGRADE_LEVEL,
  KITCHEN_MAX_LEVEL,
  NEW_UPGRADE_MAX_LEVEL,
} from './balance';
import { getCornFieldActionPoint, pointAtTile, STATION_POINTS } from './layout';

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

/** Every upgrade track starts at level 1; buys advance it from there. */
export function createDefaultUpgrades(): UpgradeLevels {
  const upgrades = {} as Record<UpgradeId, number>;
  for (const id of UPGRADE_ORDER) {
    upgrades[id] = 1;
  }
  return upgrades;
}

/** Nobody is hired on a fresh farm. */
export function createDefaultAutomation(): AutomationState {
  const automation = {} as Record<AutomationId, boolean>;
  for (const id of AUTOMATION_ORDER) {
    automation[id] = false;
  }
  return automation;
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
/** 2-tile-wide lane running from the parking spot through the gate. */
export const PICKUP_TRUCK_LANE_TILES = TILE_PLACEMENTS.truckLane;
export const PICKUP_TRUCK_ARRIVAL_POINT: Vec2 = tileRectCenter(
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
