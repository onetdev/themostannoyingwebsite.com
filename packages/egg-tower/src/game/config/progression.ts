import { EGG_TOWER_CONFIG } from '#/config';
import { tileCenterX, tileCenterZ, tileRectCenter } from '#/game/layout/grid';
import {
  AUTO_COLLECTOR_HOME_TILE,
  AUTO_TRASH_HOME_TILE,
  BARN_SILO_POINT_TILE,
  FARM_TILE_BOUNDS,
  HARVESTER_HOME_TILE,
  LAMP_TILE_POSTS,
  PAD_TILES,
  TILE_PLACEMENTS,
} from '#/game/layout/tile-map';
import type {
  AutomationState,
  BuildingsState,
  GameStats,
  UpgradeLevels,
  Vec2,
} from '#/game/types';
import { KITCHEN_MAX_LEVEL, NEW_UPGRADE_MAX_LEVEL } from './balance';
import { pointAtTile, STATION_POINTS } from './layout';

/**
 * Global upgrade tracks. Every track starts at level 1; buying from its pad
 * advances it by one level up to its max. Building-only concepts (well, dog
 * house, pier, storage pads, data-center stories) are separate stations.
 */
export const UPGRADE_ORDER = [
  'kitchen',
  'coldCellar',
  'coop',
  'silo',
  'harvester',
  'trash',
] as const;
export type UpgradeId = (typeof UPGRADE_ORDER)[number];

export interface UpgradeDefinition {
  baseCost: number;
  costGrowth: number;
  maxLevel: number;
  /** Explicit per-level costs starting at the level-2 purchase. */
  costs?: readonly number[];
  requiresBarn?: boolean;
  requiresBuilding?: 'bakery' | 'chicken-area' | 'cattle-area' | 'cold-cellar';
  requiresStat?: { stat: RequirementStat; target: number };
}

export const UPGRADE_DEFINITIONS: Record<UpgradeId, UpgradeDefinition> = {
  kitchen: {
    baseCost: 55,
    costGrowth: 1.9,
    maxLevel: KITCHEN_MAX_LEVEL,
    requiresBarn: true,
  },
  coldCellar: {
    baseCost: 70,
    costGrowth: 1.65,
    maxLevel: NEW_UPGRADE_MAX_LEVEL,
    requiresBuilding: 'cold-cellar',
  },
  coop: {
    baseCost: 40,
    costGrowth: 1.8,
    maxLevel: NEW_UPGRADE_MAX_LEVEL,
    requiresBuilding: 'chicken-area',
  },
  silo: {
    baseCost: 27,
    costGrowth: 65 / 27,
    maxLevel: NEW_UPGRADE_MAX_LEVEL,
    costs: [27, 65],
  },
  harvester: {
    baseCost: 320,
    costGrowth: 1.7,
    maxLevel: NEW_UPGRADE_MAX_LEVEL,
    requiresStat: { stat: 'wheatHarvested', target: 12 },
  },
  trash: {
    baseCost: 65,
    costGrowth: 1.8,
    maxLevel: NEW_UPGRADE_MAX_LEVEL,
  },
};

export function getUpgradeMaxLevel(id: UpgradeId): number {
  return UPGRADE_DEFINITIONS[id].maxLevel;
}

/** Station id for an upgrade track (`upgrade-<id>`). */
export function upgradeStationId(id: UpgradeId): string {
  return `upgrade-${id}`;
}

export function upgradeIdForStationId(stationId: string): UpgradeId | null {
  for (const id of UPGRADE_ORDER) {
    if (upgradeStationId(id) === stationId) {
      return id;
    }
  }
  return null;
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
  return {
    ...automation,
    harvester: false,
  };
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

// Weasels occasionally burrow up under a hen at night, drag it underground and
// slip back into their hole.
const weaselConfig = EGG_TOWER_CONFIG.weasels;
const truckConfig = EGG_TOWER_CONFIG.truck;
const simulationConfig = EGG_TOWER_CONFIG.simulation;

export const WEASEL_FIRST_INTERVAL = weaselConfig.firstIntervalSeconds;
export const WEASEL_MIN_INTERVAL = weaselConfig.minIntervalSeconds;
export const WEASEL_MAX_INTERVAL = weaselConfig.maxIntervalSeconds;
export const WEASEL_MAX_ACTIVE = weaselConfig.maxActive;
/** Hens a coop keeps safe from weasels at baseline (weasels never eat the last two). */
export const WEASEL_BASE_PROTECTED_HENS = weaselConfig.baseProtectedHens;
/** Seconds the hole opens and the weasel climbs out. */
export const WEASEL_DIG_SECONDS = weaselConfig.digSeconds;
/** Seconds the weasel grabs the hen and pulls it down into the hole. */
export const WEASEL_GRAB_SECONDS = weaselConfig.grabSeconds;
/** Seconds the weasel ducks back down and the hole closes. */
export const WEASEL_RETREAT_SECONDS = weaselConfig.retreatSeconds;

// Pickup truck: an off-schedule buyer that parks inside the gate and hauls
// large loads for a much lower per-egg price than walk-up customers.
export const PICKUP_TRUCK_CAPACITY = truckConfig.capacity;
export const PICKUP_TRUCK_FIRST_DELAY = truckConfig.firstDelaySeconds;
export const PICKUP_TRUCK_ARRIVAL_INTERVAL_MIN = truckConfig.arrivalIntervalMin;
export const PICKUP_TRUCK_ARRIVAL_INTERVAL_MAX = truckConfig.arrivalIntervalMax;
/** Seconds after the truck parks before the worker can start loading. */
export const PICKUP_TRUCK_PARK_SECONDS = truckConfig.parkSeconds;
/** Patience window once loading starts before it drives off with a partial load. */
export const PICKUP_TRUCK_MAX_WAIT_SECONDS = truckConfig.maxWaitSeconds;
/** Flat per-egg truck payout (base-only; no market/kitchen/worker bonuses). */
export const PICKUP_TRUCK_RAW_PRICE = truckConfig.rawPrice;
export const PICKUP_TRUCK_COOKED_PRICE = truckConfig.cookedPrice;
export const PICKUP_TRUCK_LOAD_RADIUS = truckConfig.loadRadius;
export const PICKUP_TRUCK_LOAD_PER_SECOND = truckConfig.loadPerSecond;
export const PICKUP_TRUCK_DRIVE_SPEED = truckConfig.driveSpeed;
/** 2-tile-wide lane running from the parking spot through the gate. */
export const PICKUP_TRUCK_LANE_TILES = TILE_PLACEMENTS.truckLane;
export const PICKUP_TRUCK_ARRIVAL_POINT: Vec2 = tileRectCenter(
  TILE_PLACEMENTS.truckParked,
);
/** Parked heading (radians): the cab faces the road to the south (+Z). */
export const PICKUP_TRUCK_PARKED_FACING = 0;
export const PICKUP_TRUCK_GATE_Z = tileCenterZ(FARM_TILE_BOUNDS.maxTZ);
export const PICKUP_TRUCK_OFFSCREEN: Vec2 = {
  x: PICKUP_TRUCK_ARRIVAL_POINT.x + 6,
  z: PICKUP_TRUCK_GATE_Z + 14,
};

/**
 * Automation hires (one-time purchase pads). The harvester is a machine driven
 * by the `harvester` upgrade track and is not an automation hire.
 */
export const AUTOMATION_ORDER = [
  'autoCollector',
  'autoCook',
  'marketRunner',
  'autoTrash',
  'feeder',
  'cat',
] as const;
/**
 * Hired automation ids plus the harvester machine. The harvester is not an
 * automation hire (it is owned by the `harvester` upgrade track), but it keeps
 * an employee record and machine definition like the crew.
 */
export type AutomationId = (typeof AUTOMATION_ORDER)[number] | 'harvester';

export type RequirementStat =
  'eggsCollected' | 'eggsCooked' | 'eggsSold' | 'eggsLaid' | 'wheatHarvested';

export interface AutomationDefinition {
  cost: number;
  wagePerMinute: number;
  home: Vec2;
  requirement?: { stat: RequirementStat; target: number };
}

export const AUTOMATION_DEFINITIONS: Record<
  AutomationId,
  AutomationDefinition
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
  feeder: {
    cost: 160,
    wagePerMinute: 4,
    home: pointAtTile(BARN_SILO_POINT_TILE),
    requirement: { stat: 'wheatHarvested', target: 12 },
  },
  cat: {
    cost: 50,
    wagePerMinute: 0,
    home: pointAtTile(PAD_TILES.cat ?? { tx: -9, tz: 12 }),
  },
  // Machine entry (purchased via the `harvester` upgrade track, not a hire).
  harvester: {
    cost: 320,
    wagePerMinute: 0,
    home: pointAtTile(HARVESTER_HOME_TILE),
    requirement: { stat: 'wheatHarvested', target: 12 },
  },
};

export function automationIdForStationId(
  stationId: string,
): (typeof AUTOMATION_ORDER)[number] | null {
  if (!stationId.startsWith('automation-')) {
    return null;
  }
  const id = stationId.slice('automation-'.length);
  return AUTOMATION_ORDER.find((entry) => entry === id) ?? null;
}

/** Harvester machine requirement (its pad stays locked until met). */
export const HARVESTER_REQUIREMENT: { stat: RequirementStat; target: number } =
  { stat: 'wheatHarvested', target: 12 };

/** Extra carrying capacity a harvester gets on top of the shared crew size. */
export const HARVESTER_BONUS_CAPACITY = simulationConfig.harvesterBonusCapacity;
/** Extra movement speed multiplier for the harvester. */
export const HARVESTER_SPEED_MULTIPLIER =
  simulationConfig.harvesterSpeedMultiplier;

/** Order the classic helpers appear in staff UI, GLB variants and achievements. */
export const FULL_CREW_ORDER = [
  'autoCollector',
  'autoCook',
  'marketRunner',
  'autoTrash',
  'feeder',
] as const;

/** Checks upgrade track building/stat locks against a live farm state. */
export function isUpgradeUnlocked(
  id: UpgradeId,
  state: Pick<
    { buildings: BuildingsState; stats: GameStats },
    'buildings' | 'stats'
  >,
): boolean {
  const definition = UPGRADE_DEFINITIONS[id];
  if (definition.requiresBarn && !state.buildings.barnBuilt) {
    return false;
  }
  switch (definition.requiresBuilding) {
    case 'bakery':
      if (!state.buildings.bakery) return false;
      break;
    case 'chicken-area':
      if (!state.buildings.chickenArea) return false;
      break;
    case 'cattle-area':
      if (!state.buildings.dairy.built) return false;
      break;
    case 'cold-cellar':
      if (!state.buildings.coldCellar) return false;
      break;
    default:
      break;
  }
  if (definition.requiresStat) {
    return (
      state.stats[definition.requiresStat.stat] >=
      definition.requiresStat.target
    );
  }
  return true;
}
