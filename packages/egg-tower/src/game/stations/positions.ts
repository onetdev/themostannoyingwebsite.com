import { type TileRect, tileCenter, tileRectCenter } from '#/game/layout/grid';
import { DAIRY_WORLD_BOUNDS, getPadTile } from '#/game/layout/positions';
import {
  DATA_CENTER_NEXT_PAD_TILE,
  PAD_TILES,
  TILE_PLACEMENTS,
} from '#/game/layout/tile-map';
import { type AutomationId, LAMP_POSTS } from '#/game/progression';
import type { PurchaseId } from '#/game/purchases/registry';
import type { Vec2 } from '#/game/types';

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
  | 'dog'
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
  /** Purchase track sold by this pad (when it maps to the registry). */
  purchaseId?: PurchaseId;
  /** Footprint for building plots (full width/depth); pads are round. */
  width?: number;
  depth?: number;
}

/** Station kinds rendered as full-footprint building plots. */
export const BUILDING_PLOT_STATION_KINDS = [
  'barn-plot',
  'chicken-area',
  'cattle-area',
  'bakery',
  'cold-cellar',
  'data-center',
  'pier',
  'well',
  'dog-house',
] as const satisfies readonly PurchaseStationKind[];

/** Runtime station ids that resolve to an authored `PAD_TILES` cell id. */
const RUNTIME_PAD_STATION_IDS = [
  'automation-autoCollector',
  'automation-autoCook',
  'automation-marketRunner',
  'automation-autoTrash',
  'automation-feeder',
  'automation-cat',
  'automation-milkHand',
  'automation-shopkeeper',
  'dog',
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
] as const;

export interface StationFootprint {
  x: number;
  z: number;
  width: number;
  depth: number;
}

function footprintFromRect(rect: TileRect): StationFootprint {
  const center = tileRectCenter(rect);
  return { x: center.x, z: center.z, width: rect.tw, depth: rect.td };
}

function footprintFromPadTile(tile: {
  tx: number;
  tz: number;
}): StationFootprint {
  return footprintFromRect({ tx: tile.tx, tz: tile.tz, tw: 1, td: 1 });
}

/**
 * Footprint of a building plot station, derived from the authored tile layout.
 * Non-plot stations (upgrades, storage, crew, actions, lamps) return null and
 * keep their 1×1 ground pad.
 */
export function getStationFootprint(
  kind: PurchaseStationKind,
): StationFootprint | null {
  switch (kind) {
    case 'barn-plot':
      return footprintFromRect(TILE_PLACEMENTS.barn);
    case 'chicken-area':
      return footprintFromRect(TILE_PLACEMENTS.chickenArea);
    case 'cattle-area':
      return footprintFromRect(TILE_PLACEMENTS.cattleArea);
    case 'bakery':
      return footprintFromRect(TILE_PLACEMENTS.bakery);
    case 'cold-cellar':
      return footprintFromRect(TILE_PLACEMENTS.coldCellar);
    case 'data-center':
      return footprintFromRect(TILE_PLACEMENTS.datacenter);
    case 'pier':
      return footprintFromRect(TILE_PLACEMENTS.pier);
    case 'well': {
      const tile = getPadTile(WELL_STATION_ID);
      return tile ? footprintFromPadTile(tile) : null;
    }
    case 'dog-house': {
      const tile = getPadTile(DOG_HOUSE_STATION_ID);
      return tile ? footprintFromPadTile(tile) : null;
    }
    default:
      return null;
  }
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
/** Cattle-area cow pad alias kept for callers that use the dairy name. */
export const DAIRY_COW_STATION_ID = COW_STATION_ID;
export const SLEEP_STATION_ID = 'sleep';
export const PIER_STATION_ID = 'pier';
export const DUCK_STATION_ID = 'duck';
export const FISH_STATION_ID = 'fish';
/** The well pad keeps its authored map cell id. */
export const WELL_STATION_ID = 'well-irrigation';
export const DOG_HOUSE_STATION_ID = 'dog-house';
export const DOG_STATION_ID = 'dog';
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

/** Cow purchase pad at its authored tile (south-east corner fallback). */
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

/** Cow pad position under the cattle-area naming. */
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
  for (const stationId of RUNTIME_PAD_STATION_IDS) {
    const position = getPadPositionOrNull(stationId);
    if (position) {
      positions[stationId] = position;
    }
  }
  // Building plots use their authored footprint centre and size so every
  // consumer (views, picker, debug overlay) agrees on the rectangle.
  for (const kind of BUILDING_PLOT_STATION_KINDS) {
    const footprint = getStationFootprint(kind);
    if (footprint) {
      positions[kind] = { x: footprint.x, z: footprint.z };
    }
  }
  positions[MARKETING_STATION_ID] = getMarketingPadPosition();
  LAMP_POSTS.forEach((_post, index) => {
    positions[lampStationId(index)] = getLampPadPosition(index);
  });
  positions[COW_STATION_ID] = getCowPadPosition();
  positions[SLEEP_STATION_ID] = padPosition('sleep');
  positions[REQUEST_TRUCK_STATION_ID] = padPosition('request-truck');
  positions[DATACENTER_BLOCK_STATION_ID] = getDataCenterPadPosition(0);
  return positions;
})();

/** Every purchase pad occupies one 1×1 tile, so its interaction radius is 0.5. */
export const PURCHASE_PAD_RADIUS = 0.5;
export const COOP_PAD_RADIUS = 0.5;
/** Coop pad descriptor; the only coop pad is the add-hen pad. */
export type CoopPadKind = 'hen';
export const DATA_CENTER_PAD_RADIUS = 0.5;
export const PIER_PAD_RADIUS = 2;

export function automationStationId(id: AutomationId): string {
  return `automation-${id}`;
}

/** Tile centre for the add-hen pad. */
export function getCoopPadPosition(
  _coop: { x: number; z: number },
  _kind: CoopPadKind = 'hen',
): Vec2 {
  return padPosition(ADD_HEN_STATION_ID);
}

/** Station id for the add-hen pad. */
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
