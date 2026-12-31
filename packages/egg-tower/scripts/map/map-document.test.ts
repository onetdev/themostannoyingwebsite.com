import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { worldConfig } from '#/config';
import {
  CATTLE_GATE_RECT,
  CATTLE_YARD_FENCE_RUNS,
  CHICKEN_GATE_RECT,
  CHICKEN_YARD_FENCE_RUNS,
} from '#/game/layout/fences';
import {
  generateIslandLayout,
  getCustomerAreaRects,
} from '#/game/layout/island-layout';
import {
  FARM_MAP_TILE_EXTENTS,
  PERIMETER_FENCE_RUNS,
  TRUCK_GATE_TILE_RECT,
} from '#/game/layout/spatial';
import {
  FARM_TILE_BOUNDS,
  GATE_TILE_RECT,
  LAMP_TILE_POSTS,
  PAD_TILES,
  TILE_PATH_SEGMENTS,
  TILE_PLACEMENTS,
} from '#/game/layout/tile-map';
import { buildFarmMapDocument, getFarmYardTiles } from './map-document';
import {
  getMapGeometry,
  MAP_PIXELS_PER_TILE,
  renderFarmMapSvg,
} from './map-svg';

const ASSET_PATH = path.join(__dirname, '..', '..', 'docs', 'map.svg');

/** Target map cell id for each runtime placement key. */
const PLACEMENT_CELL_IDS: Record<keyof typeof TILE_PLACEMENTS, string> = {
  wheatField: 'wheat-field',
  datacenter: 'datacenter',
  silo: 'silo',
  chickenArea: 'chicken-area',
  chickenCoop: 'chicken-coop',
  bushes: 'bushes',
  barn: 'barn',
  coldCellar: 'cold-cellar',
  bakery: 'bakery',
  cattleArea: 'cattle-area',
  pond: 'pond',
  pier: 'pier',
  stand: 'stand',
  trash: 'trash-can',
  truckParked: 'truck-parking',
  truckLane: 'truck-parking',
};

/** Target map cell id for each authored pad key. */
const PAD_CELL_IDS: Record<string, string> = {
  'well-irrigation': 'well-irrigation',
  'upgrade-harvester': 'silo-harvester',
  'automation-feeder': 'feeder',
  'tool-scythe': 'scythe',
  'upgrade-silo': 'silo-capacity',
  'datacenter-block': 'datacenter-block',
  'egg-storage-1': 'egg-storage-1',
  'egg-storage-2': 'egg-storage-2',
  'upgrade-coop': 'upgrade-coop',
  'bread-storage-1': 'bread-storage-1',
  'bread-storage-2': 'bread-storage-2',
  'milk-storage-1': 'milk-storage-1',
  'milk-storage-2': 'milk-storage-2',
  sleep: 'sleep',
  'dog-house': 'dog-house',
  'upgrade-kitchen': 'barn-upgrade',
  'upgrade-coldCellar': 'cellar-capacity',
  'add-hen': 'add-hen',
  'request-truck': 'request-truck',
  'upgrade-trash': 'trash-upgrade',
  cow: 'cow',
  'automation-autoCollector': 'collector',
  'automation-autoCook': 'baker',
  'automation-marketRunner': 'seller',
  'automation-autoTrash': 'trashman',
  'automation-cat': 'cat',
  'automation-milkHand': 'milk-hand',
  'automation-shopkeeper': 'shopkeeper',
  dog: 'dog',
  marketing: 'marketing',
  duck: 'duck',
  fish: 'fish',
};

describe('farm map document', () => {
  it('derives every cell from the runtime tile layout', () => {
    const document = buildFarmMapDocument();
    const ids = document.cells.map((cell) => cell.id);
    expect(document.extents).toEqual(FARM_MAP_TILE_EXTENTS);

    // Every authored placement, pad, path segment and fence run is present.
    for (const key of Object.keys(TILE_PLACEMENTS)) {
      expect(ids).toContain(
        PLACEMENT_CELL_IDS[key as keyof typeof TILE_PLACEMENTS],
      );
    }
    for (const segment of TILE_PATH_SEGMENTS) {
      expect(ids).toContain(segment.id);
    }
    for (const key of Object.keys(PAD_TILES)) {
      const expected = key.startsWith('lamp-')
        ? `lamp-${Number(key.slice(5)) + 1}`
        : (PAD_CELL_IDS[key] ?? key);
      expect(ids).toContain(expected);
    }
    expect(ids).toContain('player-spawn');
    for (const run of [
      ...PERIMETER_FENCE_RUNS,
      ...CHICKEN_YARD_FENCE_RUNS,
      ...CATTLE_YARD_FENCE_RUNS,
    ]) {
      expect(ids).toContain(run.id);
    }
    expect(ids).toContain('gate');
    expect(ids).toContain('barn-door');
  });

  it('takes fence, gate and path rectangles straight from the shared tiles', () => {
    const document = buildFarmMapDocument();
    const byId = new Map(document.cells.map((cell) => [cell.id, cell]));
    expect(byId.get('gate')?.rect).toEqual(TRUCK_GATE_TILE_RECT);
    expect(byId.get('gate-chicken')?.rect).toEqual(CHICKEN_GATE_RECT);
    expect(byId.get('gate-cattle')?.rect).toEqual(CATTLE_GATE_RECT);
    for (const run of PERIMETER_FENCE_RUNS) {
      expect(byId.get(run.id)?.rect).toEqual({
        tx: run.tx,
        tz: run.tz,
        tw: run.tw,
        td: run.td,
      });
    }
    // A path cell keeps the authored tile rect exactly.
    const segment = TILE_PATH_SEGMENTS[0];
    expect(byId.get(segment.id)?.rect).toEqual({
      tx: segment.tx,
      tz: segment.tz,
      tw: segment.tw,
      td: segment.td,
    });
  });

  it('covers the full 28×33 farm yard inside the drawing extents', () => {
    const yard = getFarmYardTiles();
    expect(yard).toEqual({
      width: FARM_TILE_BOUNDS.maxTX - FARM_TILE_BOUNDS.minTX,
      depth: FARM_TILE_BOUNDS.maxTZ - FARM_TILE_BOUNDS.minTZ,
    });
    expect(yard).toEqual({ width: 28, depth: 24 });
    const document = buildFarmMapDocument();
    expect(document.extents.minTX).toBeLessThan(FARM_TILE_BOUNDS.minTX);
    expect(document.extents.maxTX).toBeGreaterThan(FARM_TILE_BOUNDS.maxTX);
    expect(document.extents.minTZ).toBe(FARM_TILE_BOUNDS.minTZ);
    expect(document.extents.maxTZ).toBeGreaterThan(FARM_TILE_BOUNDS.maxTZ);
  });

  it('draws every authored tile placement so none silently drops out', () => {
    const document = buildFarmMapDocument();
    const ids = new Set(document.cells.map((cell) => cell.id));
    for (const key of Object.keys(TILE_PLACEMENTS)) {
      const id = PLACEMENT_CELL_IDS[key as keyof typeof TILE_PLACEMENTS];
      expect({ key, drawn: ids.has(id) }).toEqual({ key, drawn: true });
    }
  });

  it('keeps every lamp on its runtime post with 1-based target map ids', () => {
    const document = buildFarmMapDocument();
    const byId = new Map(document.cells.map((cell) => [cell.id, cell]));
    expect(LAMP_TILE_POSTS).toHaveLength(8);
    LAMP_TILE_POSTS.forEach((post, index) => {
      const lamp = byId.get(`lamp-${index + 1}`);
      expect(lamp?.rect).toEqual({
        tx: post.tx,
        tz: post.tz,
        tw: 1,
        td: 1,
      });
      expect(lamp?.label).toBe('LAMP POST');
      expect(lamp?.note).toBe('purchasable · center 50% blocked when built');
    });
  });

  it('splits the pavement around the crosswalk gap, spanning farm width plus the road-row apron', () => {
    const document = buildFarmMapDocument();
    const byId = new Map(document.cells.map((cell) => [cell.id, cell]));
    const rects = getCustomerAreaRects(
      generateIslandLayout(worldConfig.defaultIslandSeed),
    );
    const west = byId.get('pavement-west');
    const east = byId.get('pavement-east');
    expect(byId.has('pavement')).toBe(false);
    expect(west?.rect).toEqual(rects.pavementWest);
    expect(east?.rect).toEqual(rects.pavementEast);
    expect((west?.rect.tx ?? 0) + (west?.rect.tw ?? 0)).toBe(GATE_TILE_RECT.tx);
    expect(byId.get('road')?.rect).toEqual(rects.road);
  });
});

describe('farm map SVG', () => {
  it('renders at 100 px per tile with the farm yard offset from the apron envelope', () => {
    const geometry = getMapGeometry();
    expect(geometry.pxPerTile).toBe(MAP_PIXELS_PER_TILE);
    const { minTX, maxTX, minTZ, maxTZ } = FARM_MAP_TILE_EXTENTS;
    expect(geometry.width).toBe(Math.round((maxTX - minTX) * 100));
    expect(geometry.height).toBe(Math.round((maxTZ - minTZ) * 100));
    // Yard tile x = 0 sits at -minTX px, z = 0 at -minTZ px.
    expect(geometry.originX).toBe(Math.round(-minTX * 100));
    expect(geometry.originY).toBe(Math.round(-minTZ * 100));
  });

  it('renders one group per cell with its kind class', () => {
    const document = buildFarmMapDocument();
    const svg = renderFarmMapSvg(document);
    for (const cell of document.cells) {
      expect(svg).toContain(`data-cell-id="${cell.id}"`);
      expect(svg).toContain(`class="k-${cell.kind}"`);
    }
    const geometry = getMapGeometry(document);
    // The 28×5 wheat field at tile (-14, -10) → 2800×500 px.
    expect(svg).toContain(
      `<rect x="${geometry.originX - 1400}" y="${geometry.originY - 1000}" width="2800" height="500"/>`,
    );
    expect(svg).toContain(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${geometry.width}" height="${geometry.height}"`,
    );
  });

  it('restores the target map legend and grid extents', () => {
    const svg = renderFarmMapSvg();
    expect(svg).toContain('yard = 28 × 24 tiles');
    expect(svg).toContain('BOUNDARIES');
    expect(svg).toContain('CELL RULES');
    expect(svg).toContain('Wheat field (28×5)');
    expect(svg).toContain('Jagged side apron');
  });

  it('matches the checked-in map.svg asset', async () => {
    const svg = renderFarmMapSvg();
    const asset = await readFile(ASSET_PATH, 'utf8');
    expect(asset).toBe(svg);
  });
});
