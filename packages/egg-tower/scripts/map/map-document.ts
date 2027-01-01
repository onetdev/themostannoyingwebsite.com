import { worldConfig } from '#/config';
import {
  BARN_DOOR_RECT,
  CATTLE_GATE_RECT,
  CATTLE_YARD_FENCE_RUNS,
  CHICKEN_GATE_RECT,
  CHICKEN_YARD_FENCE_RUNS,
} from '#/game/layout/fences';
import type { TileRect } from '#/game/layout/grid';
import {
  generateIslandLayout,
  getApronCells,
  getCustomerAreaRects,
} from '#/game/layout/island-layout';
import {
  FARM_MAP_TILE_EXTENTS,
  FENCE_STRIP_TILES,
  PERIMETER_FENCE_RUNS,
  TRUCK_GATE_TILE_RECT,
} from '#/game/layout/spatial';
import {
  FARM_TILE_BOUNDS,
  GATE_TILE_RECT,
  PAD_TILES,
  PLAYER_SPAWN_TILE,
  POND_FEED_TILE,
  TILE_PATH_SEGMENTS,
  TILE_PLACEMENTS,
} from '#/game/layout/tile-map';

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
  /** Bold label (defaults to a humanized title). */
  label?: string;
  /** Regular-weight rule line below the label. */
  note?: string;
  /** Explicit label font size (overrides the box-size heuristic). */
  fontSize?: number;
  /** Explicit label centre Z in runtime tile units. */
  labelZ?: number;
  /** Explicit label centre X in runtime tile units. */
  labelX?: number;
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
  'bushes',
  'barn',
  'coldCellar',
  'bakery',
  'cattleArea',
  'pond',
  'pier',
  'stand',
  'trash',
  'truckParked',
] as const;

type PlacementKey = (typeof PLACEMENT_ORDER)[number];

const PLACEMENT_COPY: Record<
  PlacementKey,
  {
    id: string;
    title: string;
    kind: MapCellKind;
    label?: string;
    note?: string;
    fontSize?: number;
  }
> = {
  wheatField: {
    id: 'wheat-field',
    title: 'Wheat field 28x5',
    kind: 'field',
    label: 'WHEAT FIELD 28×5',
    note: 'walkable · every tile is harvestable · 50% movement speed while inside',
    fontSize: 14,
  },
  datacenter: {
    id: 'datacenter',
    title: 'Datacenter 5x5',
    kind: 'building',
    label: 'DATACENTER 5×5',
    note: 'purchasable building · one block per level',
  },
  silo: {
    id: 'silo',
    title: 'Silo 2x2',
    kind: 'building',
    label: 'SILO 2×2',
    note: 'pre-built · starts lvl 1',
  },
  chickenArea: {
    id: 'chicken-area',
    title: 'Chicken area 8x6',
    kind: 'building',
    label: 'CHICKEN AREA 8×6',
    note: 'purchasable · walkable yard · player-only gate · player teleports outside when built',
  },
  chickenCoop: {
    id: 'chicken-coop',
    title: 'Chicken coop 3x3',
    kind: 'overlay',
    label: 'CHICKEN COOP 3×3',
    note: 'auto-built with chicken area · non-walkable',
  },
  bushes: {
    id: 'bushes',
    title: 'Bushes 5x1',
    kind: 'building',
    label: 'BUSHES 5×1',
    note: 'non-walkable',
  },
  barn: {
    id: 'barn',
    title: 'Barn 5x3',
    kind: 'building',
    label: 'BARN 5×3',
    note: 'purchasable building · kitchen',
  },
  coldCellar: {
    id: 'cold-cellar',
    title: 'Cold cellar 1x2',
    kind: 'building',
    label: 'COLD CELLAR 1×2',
    note: 'purchasable building',
  },
  bakery: {
    id: 'bakery',
    title: 'Bakery 2x2',
    kind: 'building',
    label: 'BAKERY 2×2',
    note: 'purchasable building',
  },
  cattleArea: {
    id: 'cattle-area',
    title: 'Cattle area 5x4',
    kind: 'building',
    label: 'CATTLE AREA 5×4',
    note: 'purchasable · requires BARN · walkable yard · player-only gate',
  },
  pond: {
    id: 'pond',
    title: 'Pond 8x6',
    kind: 'building',
    label: 'POND 8×6',
    note: 'non-walkable · swimming mallard, reeds on the side',
  },
  pier: {
    id: 'pier',
    title: 'Pier 4x1',
    kind: 'overlay',
    label: 'PIER 4×1',
    note: 'purchasable · walkable only while built',
  },
  stand: {
    id: 'stand',
    title: 'Stand 3x2',
    kind: 'building',
    label: 'STAND 3×2',
    note: 'non-walkable · sales counter',
  },
  trash: {
    id: 'trash-can',
    title: 'Trash can 1x1',
    kind: 'building',
    label: 'TRASH CAN',
    note: 'building · starts lvl 1',
  },
  truckParked: {
    id: 'truck-parking',
    title: 'Truck parking spot 2x3',
    kind: 'dynamic',
    label: 'TRUCK PARKING SPOT 2×3',
    note: 'non-walkable while occupied · accessed from the road',
  },
};

/**
 * Runtime station id → target map cell id. Most pads share their id; the
 * remaining station ids keep their runtime prefix while the map keeps the
 * compact target cell id.
 */
const PAD_MAP_IDS: Record<string, string> = {
  'tool-scythe': 'scythe',
  'upgrade-kitchen': 'barn-upgrade',
  'upgrade-coldCellar': 'cellar-capacity',
  'upgrade-silo': 'silo-capacity',
  'upgrade-harvester': 'silo-harvester',
  'upgrade-trash': 'trash-upgrade',
  'automation-autoCollector': 'collector',
  'automation-autoCook': 'baker',
  'automation-marketRunner': 'seller',
  'automation-autoTrash': 'trashman',
  'automation-feeder': 'feeder',
  'automation-cat': 'cat',
  'automation-milkHand': 'milk-hand',
  'automation-shopkeeper': 'shopkeeper',
};

/** Text-only pad copy keyed by the target map cell id. */
const PAD_COPY: Record<
  string,
  { title: string; label: string; note?: string; fontSize?: number }
> = {
  'well-irrigation': {
    title: 'Well (irrigation)',
    label: 'WELL (IRRIGATION)',
    note: 'purchasable building · non-walkable',
  },
  'silo-harvester': {
    title: 'Silo-wheat harvester',
    label: 'SILO-WHEAT HARVESTER',
    note: 'purchasable · lvl 2–3',
  },
  feeder: {
    title: 'Feeder',
    label: 'FEEDER',
    note: 'purchasable · employee · one-time',
  },
  scythe: {
    title: 'Scythe',
    label: 'SCYTHE',
    note: 'purchasable tool',
  },
  'silo-capacity': {
    title: 'Silo capacity upgrade',
    label: 'SILO CAPACITY UPGRADE',
    note: 'purchasable · lvl 2–3',
  },
  'datacenter-block': {
    title: 'Datacenter block add',
    label: 'DATACENTER BLOCK ADD',
    note: 'purchasable · lvl 2–4',
  },
  'egg-storage-1': {
    title: 'Egg storage #1',
    label: 'EGG STORAGE #1',
    note: 'purchasable · requires CHICKEN COOP',
  },
  'egg-storage-2': {
    title: 'Egg storage #2',
    label: 'EGG STORAGE #2',
    note: 'purchasable · requires CHICKEN COOP',
  },
  'upgrade-coop': {
    title: 'Upgrade coop',
    label: 'UPGRADE COOP',
    note: 'purchasable · lvl 2–3',
  },
  'bread-storage-1': {
    title: 'Bread storage #1',
    label: 'BREAD STORAGE #1',
    note: 'purchasable · requires BAKERY',
  },
  'bread-storage-2': {
    title: 'Bread storage #2',
    label: 'BREAD STORAGE #2',
    note: 'purchasable · requires BAKERY',
  },
  'milk-storage-1': {
    title: 'Milk storage #1',
    label: 'MILK STORAGE #1',
    note: 'purchasable · requires CATTLE AREA',
  },
  'milk-storage-2': {
    title: 'Milk storage #2',
    label: 'MILK STORAGE #2',
    note: 'purchasable · requires CATTLE AREA',
  },
  sleep: {
    title: 'Sleep',
    label: 'SLEEP',
    note: 'action · skips the night',
  },
  'dog-house': {
    title: 'Dog house',
    label: 'DOG HOUSE',
    note: 'purchasable · unlock dog · one-time',
  },
  dog: {
    title: 'Dog',
    label: 'DOG',
    note: 'purchasable · requires DOG HOUSE · one-time',
  },
  'barn-upgrade': {
    title: 'Barn upgrade',
    label: 'BARN UPGRADE',
    note: 'purchasable · lvl 2–3',
  },
  'cellar-capacity': {
    title: 'Cellar capacity',
    label: 'CELLAR CAPACITY',
    note: 'purchasable · lvl 2–3',
  },
  'add-hen': {
    title: 'Add hen',
    label: 'ADD HEN',
    note: 'purchasable · requires CHICKEN COOP',
  },
  'request-truck': {
    title: 'Request truck',
    label: 'REQUEST TRUCK',
    note: 'purchase pad · cooldown · repurchasable',
  },
  'trash-upgrade': {
    title: 'Trash upgrade',
    label: 'TRASH UPGRADE',
    note: 'purchasable · lvl 2–3',
  },
  cow: {
    title: 'Cow',
    label: 'COW',
    note: 'purchasable · requires CATTLE AREA',
  },
  collector: {
    title: 'Collector',
    label: 'COLLECTOR',
    note: 'purchase pad · employee · one-time',
  },
  baker: {
    title: 'Baker',
    label: 'BAKER',
    note: 'purchase pad · employee · one-time',
  },
  seller: {
    title: 'Seller',
    label: 'SELLER',
    note: 'purchase pad · employee · one-time',
  },
  trashman: {
    title: 'Trashman',
    label: 'TRASHMAN',
    note: 'purchase pad · employee · one-time',
  },
  cat: {
    title: 'Cat',
    label: 'CAT',
    note: 'purchase pad · employee · one-time',
  },
  'milk-hand': {
    title: 'Milk Hand',
    label: 'MILK HAND',
    note: 'purchase pad · employee · one-time · requires CATTLE AREA',
  },
  shopkeeper: {
    title: 'Shopkeeper',
    label: 'SHOPKEEPER',
    note: 'purchase pad · employee · one-time · requires BARN',
  },
  marketing: {
    title: 'Marketing',
    label: 'MARKETING',
    note: 'purchase pad · cooldown · repeatable',
  },
  duck: {
    title: 'Pond duck',
    label: 'POND DUCK',
    note: 'purchasable · stocks the pond · one-time',
  },
  fish: {
    title: 'Pond fish',
    label: 'POND FISH',
    note: 'purchasable · stocks the pond · one-time',
  },
  'player-spawn': {
    title: 'Player spawn point',
    label: 'PLAYER SPAWN',
    note: 'start position',
  },
};

const LAMP_COPY: {
  title: string;
  label: string;
  note: string;
  fontSize?: number;
} = {
  title: 'Lamp post 1x1',
  label: 'LAMP POST',
  note: 'purchasable · center 50% blocked when built',
};

const LAMP_PAD_PREFIX = 'lamp-';

function placementCells(): MapCell[] {
  return PLACEMENT_ORDER.map((key) => {
    const copy = PLACEMENT_COPY[key];
    return {
      id: copy.id,
      kind: copy.kind,
      rect: TILE_PLACEMENTS[key],
      title: copy.title,
      label: copy.label ?? copy.title,
      note: copy.note,
      fontSize: copy.fontSize,
    };
  });
}

function apronCells(): MapCell[] {
  const layout = generateIslandLayout(worldConfig.defaultIslandSeed);
  const rows = new Map<
    string,
    { minTX: number; maxTX: number; tz: number; side: 'west' | 'east' }
  >();
  for (const cell of getApronCells(layout)) {
    const key = `${cell.side}:${cell.tz}`;
    const existing = rows.get(key);
    if (existing) {
      existing.minTX = Math.min(existing.minTX, cell.tx);
      existing.maxTX = Math.max(existing.maxTX, cell.tx + 1);
    } else {
      rows.set(key, {
        minTX: cell.tx,
        maxTX: cell.tx + 1,
        tz: cell.tz,
        side: cell.side,
      });
    }
  }
  return [...rows.values()].map((run) => ({
    id: `apron-${run.side}-${run.tz}`,
    kind: 'terrain' as const,
    rect: {
      tx: run.minTX,
      tz: run.tz,
      tw: run.maxTX - run.minTX,
      td: 1,
    },
    title: 'Grass apron (jagged side edge)',
    note: 'non-walkable decor',
    fontSize: 8,
  }));
}

function terrainCells(): MapCell[] {
  const layout = generateIslandLayout(worldConfig.defaultIslandSeed);
  const customer = getCustomerAreaRects(layout);
  return [
    ...apronCells(),
    {
      id: 'pavement-west',
      kind: 'terrain' as const,
      rect: customer.pavementWest,
      title: 'Pavement (west)',
      label: 'PAVEMENT',
      note: 'customers only · strictly left → right · player non-walkable',
      fontSize: 10,
    },
    {
      id: 'pavement-east',
      kind: 'terrain' as const,
      rect: customer.pavementEast,
      title: 'Pavement (east)',
      label: 'PAVEMENT',
      note: 'customers only · strictly left → right · player non-walkable',
      fontSize: 10,
    },
    {
      id: 'road',
      kind: 'terrain' as const,
      rect: customer.road,
      title: 'Road (2+2 lanes)',
      label: 'ROAD - 2+2',
      note: 'vehicles only · non-walkable',
      fontSize: 13,
    },
  ];
}

function pathCells(): MapCell[] {
  return TILE_PATH_SEGMENTS.map((segment) => ({
    id: segment.id,
    kind: 'path',
    rect: { tx: segment.tx, tz: segment.tz, tw: segment.tw, td: segment.td },
    title: 'Dirt path',
    label: 'DIRT PATH',
    fontSize: 11,
  }));
}

function fenceCells(): MapCell[] {
  const stripPx = Math.round(FENCE_STRIP_TILES * 100);
  return [
    ...PERIMETER_FENCE_RUNS,
    ...CHICKEN_YARD_FENCE_RUNS,
    ...CATTLE_YARD_FENCE_RUNS,
  ].map((run) => ({
    id: run.id,
    kind: 'fence',
    rect: { tx: run.tx, tz: run.tz, tw: run.tw, td: run.td },
    title: `Fence (non-walkable, ${stripPx} px off-grid strip)`,
  }));
}

function gateCells(): MapCell[] {
  return [
    {
      id: 'crosswalk',
      kind: 'dynamic',
      rect: GATE_TILE_RECT,
      title: 'Crosswalk 2x1',
      label: 'CROSSWALK 2×1',
      note: 'customers + truck only · customers wait while truck moves',
    },
    {
      id: 'gate',
      kind: 'overlay',
      rect: TRUCK_GATE_TILE_RECT,
      title: 'Truck gate (off-grid strip)',
      label: 'GATE · opens while truck arrives, parks or leaves',
      fontSize: 6.5,
    },
    {
      id: 'barn-door',
      kind: 'gate',
      rect: BARN_DOOR_RECT,
      title: 'Barn door opening',
    },
    {
      id: 'gate-chicken',
      kind: 'overlay',
      rect: CHICKEN_GATE_RECT,
      title: 'Chicken area gate 1x1',
      label: 'GATE 1×1',
      note: 'player only · animals blocked',
    },
    {
      id: 'gate-cattle',
      kind: 'overlay',
      rect: CATTLE_GATE_RECT,
      title: 'Cattle area gate 1x1',
      label: 'GATE 1×1',
      note: 'player only · animals blocked',
    },
  ];
}

function pondCells(): MapCell[] {
  return [
    {
      id: 'pond-feed',
      kind: 'overlay',
      rect: {
        tx: POND_FEED_TILE.tx,
        tz: POND_FEED_TILE.tz,
        tw: 1,
        td: 1,
      },
      title: 'Pond feed spot 1x1',
      label: 'FEED SPOT',
      note: 'interaction · needs PIER + POND FISH · pays 1 wheat',
    },
  ];
}

function padCellId(stationId: string): string {
  const mapped = PAD_MAP_IDS[stationId];
  if (mapped) return mapped;
  if (stationId.startsWith(LAMP_PAD_PREFIX)) {
    const index = Number(stationId.slice(LAMP_PAD_PREFIX.length));
    return `lamp-${index + 1}`;
  }
  return stationId;
}

function padCells(): MapCell[] {
  const pads = Object.entries(PAD_TILES).map(([stationId, tile]) => {
    const id = padCellId(stationId);
    const isLamp = stationId.startsWith(LAMP_PAD_PREFIX);
    const copy = isLamp ? LAMP_COPY : PAD_COPY[id];
    if (!copy) {
      throw new Error(`missing map copy for pad cell ${id}`);
    }
    return {
      id,
      kind: 'pad' as const,
      rect: { tx: tile.tx, tz: tile.tz, tw: 1, td: 1 },
      title: copy.title,
      label: copy.label,
      note: copy.note,
      fontSize: copy.fontSize,
    };
  });
  return [
    ...pads,
    {
      id: 'player-spawn',
      kind: 'pad',
      rect: {
        tx: PLAYER_SPAWN_TILE.tx,
        tz: PLAYER_SPAWN_TILE.tz,
        tw: 1,
        td: 1,
      },
      ...PAD_COPY['player-spawn'],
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
      ...pondCells(),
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
