import {
  BARN_DOOR_RECT,
  CATTLE_GATE_RECT,
  CATTLE_YARD_FENCE_RUNS,
  CHICKEN_GATE_RECT,
  CHICKEN_YARD_FENCE_RUNS,
} from '../game/layout/fences';
import type { TileRect } from '../game/layout/grid';
import {
  CUSTOMER_PAVEMENT_TILE_RECT,
  CUSTOMER_ROAD_TILE_RECT,
  FARM_DECOR_TILE_RECTS,
  FARM_MAP_TILE_EXTENTS,
  FENCE_STRIP_TILES,
  PERIMETER_FENCE_RUNS,
  TRUCK_GATE_TILE_RECT,
} from '../game/layout/spatial';
import {
  FARM_TILE_BOUNDS,
  GATE_TILE_RECT,
  PAD_TILES,
  PLAYER_SPAWN_TILE,
  TILE_PATH_SEGMENTS,
  TILE_PLACEMENTS,
} from '../game/layout/tile-map';

/**
 * Pure map document shared by the SVG exporter and its tests.
 *
 * Every rectangle comes from the runtime spatial descriptors, so the exported
 * farm map cannot drift away from the layout the game actually simulates. The
 * copy table below is text only: it deliberately holds no coordinates.
 */
export type MapCellKind =
  | 'terrain'
  | 'field'
  | 'path'
  | 'building'
  | 'pad'
  | 'dynamic'
  | 'overlay'
  | 'fence'
  | 'gate';

export interface MapCell {
  id: string;
  kind: MapCellKind;
  rect: TileRect;
  title: string;
  label?: string;
  note?: string;
  /** Free area inside a big cell, used when an overlay covers its middle. */
  labelAlign?: 'center' | 'north' | 'south';
}

export interface FarmMapDocument {
  extents: { minTX: number; maxTX: number; minTZ: number; maxTZ: number };
  cells: readonly MapCell[];
  pathCount: number;
  fenceStripTiles: number;
}

const PLACEMENT_ORDER = [
  'wheatField',
  'datacenter',
  'silo',
  'chickenArea',
  'chickenCoop',
  'pond',
  'barn',
  'dairy',
  'bakery',
  'coldCellar',
  'stand',
  'trash',
  'truckParked',
] as const;

const PLACEMENT_COPY: Record<
  (typeof PLACEMENT_ORDER)[number],
  {
    title: string;
    kind: MapCellKind;
    note?: string;
    labelAlign?: MapCell['labelAlign'];
  }
> = {
  wheatField: {
    title: 'Wheat field',
    kind: 'field',
    note: 'walkable crop field',
  },
  datacenter: {
    title: 'Datacenter',
    kind: 'building',
    note: 'purchasable · one block per level',
  },
  silo: {
    title: 'Silo',
    kind: 'building',
    note: 'pre-built · starts at level 1',
  },
  chickenArea: {
    title: 'Chicken area',
    kind: 'building',
    note: 'purchasable · fenced yard · player-only gate',
    labelAlign: 'south',
  },
  chickenCoop: {
    title: 'Chicken coop',
    kind: 'overlay',
    note: 'built with the chicken area',
  },
  pond: {
    title: 'Pond',
    kind: 'building',
    note: 'non-walkable water',
  },
  barn: {
    title: 'Barn',
    kind: 'building',
    note: 'purchasable · houses the kitchen',
  },
  dairy: {
    title: 'Dairy pasture',
    kind: 'building',
    note: 'purchasable · fenced pasture · player-only gate',
  },
  bakery: {
    title: 'Bakery',
    kind: 'building',
    note: 'purchasable building',
  },
  coldCellar: {
    title: 'Cold cellar',
    kind: 'building',
    note: 'purchasable building',
  },
  stand: {
    title: 'Stand',
    kind: 'building',
    note: 'sales counter',
  },
  trash: {
    title: 'Trash can',
    kind: 'building',
    note: 'walk into it to dispose of rotten goods',
  },
  truckParked: {
    title: 'Truck parking',
    kind: 'dynamic',
    note: 'blocked while the truck is parked',
  },
};

/** Text-only pad copy keyed by the authored station id. */
const PAD_COPY: Record<string, { title: string; note?: string }> = {
  silo: { title: 'Silo upgrade', note: 'purchasable · levels 2-3' },
  'tool-scythe': { title: 'Scythe', note: 'purchasable tool' },
  bakery: { title: 'Bakery', note: 'purchasable building' },
  dairy: { title: 'Dairy', note: 'purchasable · requires barn' },
  'dairy-cow': { title: 'Cow', note: 'purchasable · requires dairy' },
  'upgrade-worker': { title: 'Worker upgrade', note: 'upgrade track' },
  'upgrade-market': { title: 'Market upgrade', note: 'upgrade track' },
  'upgrade-kitchen': { title: 'Barn upgrade', note: 'upgrade track' },
  'upgrade-coldCellar': { title: 'Cellar capacity', note: 'upgrade track' },
  'upgrade-irrigation': { title: 'Well (irrigation)', note: 'upgrade track' },
  'upgrade-guardDog': { title: 'Dog house', note: 'upgrade track' },
  'upgrade-bakery': { title: 'Bread storage', note: 'upgrade track' },
  'upgrade-dairy': { title: 'Milk storage', note: 'upgrade track' },
  'automation-autoCollector': { title: 'Collector', note: 'hires an employee' },
  'automation-autoCook': { title: 'Baker', note: 'hires an employee' },
  'automation-marketRunner': { title: 'Seller', note: 'hires an employee' },
  'automation-autoTrash': { title: 'Trashman', note: 'hires an employee' },
  'automation-harvester': { title: 'Harvester', note: 'hires an employee' },
  marketing: { title: 'Marketing', note: 'repeatable campaign' },
  'coop-0-hen': { title: 'Add hen', note: 'requires chicken area' },
  'coop-0-quota': { title: 'Egg quota', note: 'requires chicken area' },
  'coop-0-storage': { title: 'Egg storage', note: 'requires chicken area' },
};

const LAMP_PAD_PREFIX = 'lamp-';

function humanize(id: string): string {
  return id
    .replace(/^automation-/, '')
    .replace(/^coop-0-/, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function placementCells(): MapCell[] {
  return PLACEMENT_ORDER.map((key) => {
    const copy = PLACEMENT_COPY[key];
    return {
      id: key,
      kind: copy.kind,
      rect: TILE_PLACEMENTS[key],
      title: copy.title,
      label: copy.title,
      note: copy.note,
      labelAlign: copy.labelAlign,
    };
  });
}

function terrainCells(): MapCell[] {
  const decor = Object.values(FARM_DECOR_TILE_RECTS);
  return [
    ...decor.map((rect) => ({
      id: rect.id,
      kind: 'terrain' as const,
      rect,
      title: 'Decor grass',
      label: 'Grass with trees',
      note: 'non-walkable decor',
    })),
    {
      id: 'pavement',
      kind: 'terrain' as const,
      rect: CUSTOMER_PAVEMENT_TILE_RECT,
      title: 'Pavement',
      label: 'Pavement',
      note: 'customers only · left → right',
    },
    {
      id: 'road',
      kind: 'terrain' as const,
      rect: CUSTOMER_ROAD_TILE_RECT,
      title: 'Road',
      label: 'Road (2-way)',
      note: 'vehicles only',
    },
  ];
}

function pathCells(): MapCell[] {
  return TILE_PATH_SEGMENTS.map((segment) => ({
    id: segment.id,
    kind: 'path',
    rect: { tx: segment.tx, tz: segment.tz, tw: segment.tw, td: segment.td },
    title: 'Dirt path',
    label: 'Dirt path',
  }));
}

function fenceCells(): MapCell[] {
  return [
    ...PERIMETER_FENCE_RUNS,
    ...CHICKEN_YARD_FENCE_RUNS,
    ...CATTLE_YARD_FENCE_RUNS,
  ].map((run) => ({
    id: run.id,
    kind: 'fence',
    rect: { tx: run.tx, tz: run.tz, tw: run.tw, td: run.td },
    title: 'Fence',
  }));
}

function gateCells(): MapCell[] {
  return [
    {
      id: 'crosswalk',
      kind: 'dynamic',
      rect: GATE_TILE_RECT,
      title: 'Crosswalk',
      label: 'Crosswalk',
      note: 'customers + truck',
    },
    {
      id: 'truck-gate',
      kind: 'gate',
      rect: TRUCK_GATE_TILE_RECT,
      title: 'Truck gate',
      note: 'opens while the truck arrives, parks or leaves',
    },
    {
      id: 'barn-door',
      kind: 'gate',
      rect: BARN_DOOR_RECT,
      title: 'Barn door',
      note: 'opening into the dairy pasture',
    },
    {
      id: 'chicken-gate',
      kind: 'overlay',
      rect: CHICKEN_GATE_RECT,
      title: 'Chicken gate',
      note: 'player only · animals blocked',
    },
    {
      id: 'cattle-gate',
      kind: 'overlay',
      rect: CATTLE_GATE_RECT,
      title: 'Cattle gate',
      note: 'player only · animals blocked',
    },
  ];
}

function padCells(): MapCell[] {
  return Object.entries(PAD_TILES).map(([id, tile]) => {
    const copy = PAD_COPY[id];
    const isLamp = id.startsWith(LAMP_PAD_PREFIX);
    const title = copy?.title ?? (isLamp ? 'Lamp post' : humanize(id));
    return {
      id: `pad-${id}`,
      kind: 'pad',
      rect: { tx: tile.tx, tz: tile.tz, tw: 1, td: 1 },
      title,
      label: title,
      note: copy?.note ?? (isLamp ? 'purchasable street lamp' : undefined),
    };
  });
}

function markerCells(): MapCell[] {
  return [
    {
      id: 'player-spawn',
      kind: 'pad',
      rect: {
        tx: PLAYER_SPAWN_TILE.tx,
        tz: PLAYER_SPAWN_TILE.tz,
        tw: 1,
        td: 1,
      },
      title: 'Player spawn',
      label: 'Spawn',
    },
  ];
}

/** Builds the pure, coordinate-derived farm map document. */
export function buildFarmMapDocument(): FarmMapDocument {
  return {
    extents: FARM_MAP_TILE_EXTENTS,
    cells: [
      ...terrainCells(),
      ...pathCells(),
      ...placementCells(),
      ...padCells(),
      ...markerCells(),
      ...gateCells(),
      ...fenceCells(),
    ],
    pathCount: TILE_PATH_SEGMENTS.length,
    fenceStripTiles: FENCE_STRIP_TILES,
  };
}

/** Farm yard size in tiles, used by the legend copy. */
export function getFarmYardTiles(): { width: number; depth: number } {
  return {
    width: FARM_TILE_BOUNDS.maxTX - FARM_TILE_BOUNDS.minTX,
    depth: FARM_TILE_BOUNDS.maxTZ - FARM_TILE_BOUNDS.minTZ,
  };
}
