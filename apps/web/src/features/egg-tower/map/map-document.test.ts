import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  CATTLE_GATE_RECT,
  CATTLE_YARD_FENCE_RUNS,
  CHICKEN_GATE_RECT,
  CHICKEN_YARD_FENCE_RUNS,
} from '../game/layout/fences';
import {
  FARM_MAP_TILE_EXTENTS,
  PERIMETER_FENCE_RUNS,
  TRUCK_GATE_TILE_RECT,
} from '../game/layout/spatial';
import {
  FARM_TILE_BOUNDS,
  PAD_TILES,
  TILE_PATH_SEGMENTS,
  TILE_PLACEMENTS,
} from '../game/layout/tile-map';
import { buildFarmMapDocument, getFarmYardTiles } from './map-document';
import {
  getMapGeometry,
  MAP_PIXELS_PER_TILE,
  renderFarmMapSvg,
} from './map-svg';

const ASSET_PATH = path.join(__dirname, '..', 'assets', 'map.svg');

describe('farm map document', () => {
  it('derives every cell from the runtime tile layout', () => {
    const document = buildFarmMapDocument();
    const ids = document.cells.map((cell) => cell.id);
    expect(document.extents).toEqual(FARM_MAP_TILE_EXTENTS);

    // Every authored placement, pad, path segment and fence run is present.
    for (const id of Object.keys(TILE_PLACEMENTS)) {
      // The truck parking cell stands in for the runtime-only lane rect.
      const cellId = id === 'truckLane' ? 'truckParked' : id;
      expect(ids).toContain(cellId);
    }
    for (const segment of TILE_PATH_SEGMENTS) {
      expect(ids).toContain(segment.id);
    }
    for (const id of Object.keys(PAD_TILES)) {
      expect(ids).toContain(`pad-${id}`);
    }
    for (const run of [
      ...PERIMETER_FENCE_RUNS,
      ...CHICKEN_YARD_FENCE_RUNS,
      ...CATTLE_YARD_FENCE_RUNS,
    ]) {
      expect(ids).toContain(run.id);
    }
    expect(ids).toContain('truck-gate');
    expect(ids).toContain('barn-door');
  });

  it('takes fence, gate and path rectangles straight from the shared tiles', () => {
    const document = buildFarmMapDocument();
    const byId = new Map(document.cells.map((cell) => [cell.id, cell]));
    expect(byId.get('truck-gate')?.rect).toEqual(TRUCK_GATE_TILE_RECT);
    expect(byId.get('chicken-gate')?.rect).toEqual(CHICKEN_GATE_RECT);
    expect(byId.get('cattle-gate')?.rect).toEqual(CATTLE_GATE_RECT);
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
    expect(yard).toEqual({ width: 28, depth: 33 });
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
      // The truck lane shares the parked footprint cell.
      const id = key === 'truckLane' ? 'truckParked' : key;
      expect({ key, drawn: ids.has(id) }).toEqual({ key, drawn: true });
    }
  });
});

describe('farm map SVG', () => {
  it('renders at 100 px per tile with the farm yard offset from the decor', () => {
    const geometry = getMapGeometry();
    expect(geometry.pxPerTile).toBe(MAP_PIXELS_PER_TILE);
    expect(geometry.width).toBe(4040);
    expect(geometry.height).toBe(4000);
    // Yard tile x = 0 sits at 2020 px, matching the target drawing.
    expect(geometry.originX).toBe(2020);
    expect(geometry.originY).toBe(1000);
  });

  it('renders one group per cell with its kind and pixel size', () => {
    const document = buildFarmMapDocument();
    const svg = renderFarmMapSvg(document);
    for (const cell of document.cells) {
      expect(svg).toContain(`data-cell-id="${cell.id}"`);
      expect(svg).toContain(`data-cell-kind="${cell.kind}"`);
    }
    // The wheat field is 28×14 tiles → 2800×1400 px.
    expect(svg).toContain('data-cell-size="2800.00x1400.00"');
    expect(svg).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="4040" height="4000"',
    );
  });

  it('matches the checked-in map.svg asset', async () => {
    const svg = renderFarmMapSvg();
    const asset = await readFile(ASSET_PATH, 'utf8');
    expect(asset).toBe(svg);
  });
});
