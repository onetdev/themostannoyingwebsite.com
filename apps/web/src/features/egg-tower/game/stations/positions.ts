import {
  type AutomationId,
  DAIRY_WORLD_BOUNDS,
  FARM_LAYOUT,
  getDairyPadPosition,
  getPadTile,
  LAMP_POSTS,
  upgradeStationId,
} from '../config';
import { tileCenter, tileRectCenter } from '../layout/grid';
import { DATA_CENTER_NEXT_PAD_TILE, PAD_TILES } from '../layout/tile-map';
import type { Vec2 } from '../types';

export type PurchaseStationKind =
  | 'upgrade'
  | 'coop-hen'
  | 'egg-storage'
  | 'bread-storage'
  | 'milk-storage'
  | 'automation'
  | 'data-center'
  | 'data-center-block'
  | 'barn-plot'
  | 'chicken-area'
  | 'silo'
  | 'scythe'
  | 'bakery'
  | 'cold-cellar'
  | 'cattle-area'
  | 'marketing'
  | 'lamp'
  | 'cow'
  | 'well'
  | 'dog-house'
  | 'pier'
  | 'duck'
  | 'fish'
  | 'request-truck';

export interface PurchaseStation {
  id: string;
  kind: PurchaseStationKind;
  x: number;
  z: number;
  radius: number;
  cost: number;
  bank: number;
  locked: boolean;
  /** Footprint for plot outlines (full width/depth); pads are round. */
  width?: number;
  depth?: number;
}

export function padPosition(stationId: string): Vec2 {
  const tile = getPadTile(stationId);
  if (!tile) {
    throw new Error(`missing pad tile for ${stationId}`);
  }
  return tileRectCenter({ tx: tile.tx, tz: tile.tz, tw: 1, td: 1 });
}

/** Authored pad tile center, or null while the layout sheet has no tile yet. */
function getPadPositionOrNull(stationId: string): Vec2 | null {
  const tile = getPadTile(stationId);
  return tile ? tileCenter(tile.tx, tile.tz) : null;
}

export const MARKETING_STATION_ID = 'marketing';
export const COW_STATION_ID = 'cow';
/** Legacy name from the old map (the cow pad now sits at the south-east corner). */
export const DAIRY_COW_STATION_ID = COW_STATION_ID;
export const SLEEP_STATION_ID = 'sleep';
export const PIER_STATION_ID = 'pier';
export const DUCK_STATION_ID = 'duck';
export const FISH_STATION_ID = 'fish';
/** The well pad keeps its authored map cell id. */
export const WELL_STATION_ID = 'well-irrigation';
export const DOG_HOUSE_STATION_ID = 'dog-house';
export const REQUEST_TRUCK_STATION_ID = 'request-truck';
export const DATA_CENTER_STATION_ID = 'data-center';
export const DATACENTER_BLOCK_STATION_ID = 'datacenter-block';
export const BARN_STATION_ID = 'barn-plot';
export const CHICKEN_AREA_STATION_ID = 'chicken-area';
export const BAKERY_STATION_ID = 'bakery';
export const COLD_CELLAR_STATION_ID = 'cold-cellar';
export const CATTLE_AREA_STATION_ID = 'cattle-area';
export const SCYTHE_STATION_ID = 'scythe';
export const COOP_UPGRADE_STATION_ID = 'upgrade-coop';
export const ADD_HEN_STATION_ID = 'add-hen';

export function lampStationId(index: number): string {
  return `lamp-${index}`;
}

/** Marketing campaign pad at its authored tile. */
export function getMarketingPadPosition(): Vec2 {
  return (
    getPadPositionOrNull(MARKETING_STATION_ID) ??
    padPosition(MARKETING_STATION_ID)
  );
}

/**
 * Lamp pad sits beside its lamp post. Layout tiles are preferred once authored;
 * until then the pad is offset just south of the post.
 */
export function getLampPadPosition(index: number): Vec2 {
  const authored = getPadPositionOrNull(lampStationId(index));
  if (authored) {
    return authored;
  }
  const post = LAMP_POSTS[index];
  return post ? { x: post.x, z: post.z + 0.5 } : { x: 0, z: 0 };
}

/** Cow purchase pad at the south-east corner, or its authored tile. */
export function getCowPadPosition(): Vec2 {
  const authored = getPadPositionOrNull(COW_STATION_ID);
  if (authored) {
    return authored;
  }
  return {
    x: DAIRY_WORLD_BOUNDS.maxX + 0.5,
    z: DAIRY_WORLD_BOUNDS.maxZ + 0.5,
  };
}

/** Legacy alias kept for callers that still ask for the dairy cow pad. */
export function getDairyCowPadPosition(): Vec2 {
  return getCowPadPosition();
}

export function getEggStoragePadPosition(tier: 1 | 2): Vec2 {
  return padPosition(`egg-storage-${tier}`);
}

export function getBreadStoragePadPosition(tier: 1 | 2): Vec2 {
  return padPosition(`bread-storage-${tier}`);
}

export function getMilkStoragePadPosition(tier: 1 | 2): Vec2 {
  return padPosition(`milk-storage-${tier}`);
}

export function getDataCenterPadPosition(_level: number): Vec2 {
  return tileCenter(DATA_CENTER_NEXT_PAD_TILE.tx, DATA_CENTER_NEXT_PAD_TILE.tz);
}

export const PURCHASE_PAD_POSITIONS: Record<string, Vec2> = (() => {
  const positions: Record<string, Vec2> = {};
  for (const cellId of Object.keys(PAD_TILES)) {
    positions[cellId] = padPosition(cellId);
  }
  // Runtime station ids that differ from the authored map cell ids.
  for (const stationId of [
    'automation-autoCollector',
    'automation-autoCook',
    'automation-marketRunner',
    'automation-autoTrash',
    'automation-feeder',
    'automation-cat',
    'tool-scythe',
    'scythe',
    'silo-capacity',
    'barn-upgrade',
    'upgrade-kitchen',
    'cellar-capacity',
    'upgrade-coldCellar',
    'upgrade-silo',
    'upgrade-harvester',
    'upgrade-trash',
    'upgrade-coop',
    'silo-harvester',
    'feeder',
    'cat',
  ]) {
    const position = getPadPositionOrNull(stationId);
    if (position) {
      positions[stationId] = position;
    }
  }
  positions['barn-plot'] = {
    x: FARM_LAYOUT.kitchen.x,
    z: FARM_LAYOUT.kitchen.z,
  };
  positions['chicken-area'] = FARM_LAYOUT.coops[0] ?? tileCenter(9, 3);
  positions['cattle-area'] = getDairyPadPosition();
  positions[MARKETING_STATION_ID] = getMarketingPadPosition();
  LAMP_POSTS.forEach((_post, index) => {
    positions[lampStationId(index)] = getLampPadPosition(index);
  });
  positions[COW_STATION_ID] = getCowPadPosition();
  positions[WELL_STATION_ID] = padPosition(WELL_STATION_ID);
  positions[DOG_HOUSE_STATION_ID] = padPosition(DOG_HOUSE_STATION_ID);
  positions[PIER_STATION_ID] = {
    x: FARM_LAYOUT.pier.x,
    z: FARM_LAYOUT.pier.z,
  };
  positions[SLEEP_STATION_ID] = padPosition('sleep');
  positions[REQUEST_TRUCK_STATION_ID] = padPosition('request-truck');
  positions[DATACENTER_BLOCK_STATION_ID] = getDataCenterPadPosition(0);
  return positions;
})();

/** Every purchase pad occupies one 1×1 tile, so its interaction radius is 0.5. */
export const PURCHASE_PAD_RADIUS = 0.5;
export const COOP_PAD_RADIUS = 0.5;
/**
 * Legacy coop pad descriptor kept minimal for imports; the old coop-hen/quota/
 * storage pads are replaced by `add-hen`, `upgrade-coop` and the egg storage
 * pads.
 */
export type CoopPadKind = 'hen';
export const DATA_CENTER_PAD_RADIUS = 0.5;
export const PIER_PAD_RADIUS = 2;

export function automationStationId(id: AutomationId): string {
  return `automation-${id}`;
}

export { upgradeStationId };

/** Tile center for the add-hen pad (`coop-0-hen` in the old registry). */
export function getCoopPadPosition(
  _coop: { x: number; z: number },
  _kind: CoopPadKind = 'hen',
): Vec2 {
  return padPosition(ADD_HEN_STATION_ID);
}

/** Kept for contract tests that iterate coop pads; only the add-hen pad remains. */
export function coopStationId(_coopIndex: number, _kind: CoopPadKind): string {
  return ADD_HEN_STATION_ID;
}

export function parseCoopStationIndex(stationId: string): number {
  return stationId === ADD_HEN_STATION_ID ? 0 : -1;
}

export function parseLampStationIndex(stationId: string): number | null {
  const match = /^lamp-(\d+)$/.exec(stationId);
  if (!match) {
    return null;
  }
  const index = Number(match[1]);
  return Number.isInteger(index) && index >= 0 && index < LAMP_POSTS.length
    ? index
    : null;
}
