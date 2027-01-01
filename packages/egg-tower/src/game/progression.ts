import { tileCenterX, tileCenterZ, tileRectCenter } from '#/game/layout/grid';
import { pointAtTile, STATION_POINTS } from '#/game/layout/positions';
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
import { getTruckManeuverRoute } from '#/game/layout/truck-maneuver';
import type { AutomationState, Vec2 } from '#/game/types';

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

// Pickup truck geometry (the truck's tunables live in truckConfig).
/** 2-tile-wide lane running from the parking spot through the gate. */
export const PICKUP_TRUCK_LANE_TILES = TILE_PLACEMENTS.truckLane;
export const PICKUP_TRUCK_ARRIVAL_POINT: Vec2 = tileRectCenter(
  TILE_PLACEMENTS.truckParked,
);
/** Parked heading (radians): the cab faces the road to the south (+Z). */
export const PICKUP_TRUCK_PARKED_FACING = 0;
export const PICKUP_TRUCK_GATE_Z = tileCenterZ(FARM_TILE_BOUNDS.maxTZ);
/** Default-seed road exit point (east end of the main road, on the island). */
export const PICKUP_TRUCK_OFFSCREEN: Vec2 = getTruckManeuverRoute().exitPoint;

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
  'milkHand',
  'shopkeeper',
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
  milkHand: {
    cost: 140,
    wagePerMinute: 3,
    home: { x: STATION_POINTS.kitchen.x, z: STATION_POINTS.kitchen.z },
  },
  shopkeeper: {
    cost: 160,
    wagePerMinute: 3,
    home: { x: STATION_POINTS.stand.x, z: STATION_POINTS.stand.z },
    requirement: { stat: 'eggsSold', target: 10 },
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

/** Order the classic helpers appear in staff UI, GLB variants and achievements. */
export const FULL_CREW_ORDER = [
  'autoCollector',
  'autoCook',
  'marketRunner',
  'autoTrash',
  'feeder',
] as const;
