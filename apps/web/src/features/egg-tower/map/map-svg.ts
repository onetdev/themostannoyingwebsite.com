import { BARN_DOOR_RECT } from '../game/layout/fences';
import { tileRectToWorld } from '../game/layout/grid';
import {
  CATTLE_GATE_TILE,
  CHICKEN_GATE_TILE,
  FARM_TILE_BOUNDS,
} from '../game/layout/tile-map';
import {
  buildFarmMapDocument,
  type FarmMapDocument,
  getFarmYardTiles,
  type MapCell,
  type MapCellKind,
} from './map-document';

/** Pixels per world tile in the exported drawing. */
export const MAP_PIXELS_PER_TILE = 100;

/** Vertical grid lines span the farm yard rows. */
function farmYardHeightPx(geometry: MapGeometry): number {
  return (FARM_TILE_BOUNDS.maxTZ - FARM_TILE_BOUNDS.minTZ) * geometry.pxPerTile;
}

/** Map kind → fill/stroke style, keyed exactly like the document kinds. */
const KIND_STYLE: Record<
  MapCellKind,
  {
    fill: string;
    stroke: string;
    width: string;
    dash?: string;
    fillOpacity?: number;
  }
> = {
  terrain: { fill: '#eaf2ff', stroke: '#9fbbe6', width: '1.0' },
  field: { fill: '#f2f8e9', stroke: '#a9cf7f', width: '1.0' },
  path: { fill: '#fbf1dc', stroke: '#d3b278', width: '1.0' },
  building: { fill: '#dbe7fb', stroke: '#7091d0', width: '1.5' },
  pad: { fill: '#eee8ff', stroke: '#9b86dd', width: '1.0' },
  dynamic: {
    fill: '#fff0dd',
    stroke: '#d8985a',
    width: '1.0',
    dash: '6 4',
  },
  overlay: {
    fill: '#e2fbee',
    stroke: '#4fab7a',
    width: '1.0',
    dash: '4 3',
  },
  fence: {
    fill: '#5c6675',
    stroke: '#3f4753',
    width: '1.0',
    fillOpacity: 0.78,
  },
  gate: {
    fill: '#fff4d6',
    stroke: '#c89a3a',
    width: '1.4',
    dash: '4 3',
  },
};

/** Paint order: ground first, then props/overlays and boundaries last. */
export const MAP_KIND_ORDER: readonly MapCellKind[] = [
  'terrain',
  'field',
  'path',
  'building',
  'pad',
  'dynamic',
  'overlay',
  'fence',
  'gate',
];

interface MapGeometry {
  width: number;
  height: number;
  /** Pixels from the left drawing edge to tile x = 0. */
  originX: number;
  /** Pixels from the top drawing edge to tile z = 0. */
  originY: number;
  pxPerTile: number;
}

/** Converts the document extents into drawing geometry at 100 px per tile. */
export function getMapGeometry(
  document: FarmMapDocument = buildFarmMapDocument(),
  pxPerTile = MAP_PIXELS_PER_TILE,
): MapGeometry {
  const { minTX, maxTX, minTZ, maxTZ } = document.extents;
  return {
    width: Math.round((maxTX - minTX) * pxPerTile),
    height: Math.round((maxTZ - minTZ) * pxPerTile),
    originX: Math.round(-minTX * pxPerTile),
    originY: Math.round(-minTZ * pxPerTile),
    pxPerTile,
  };
}

interface PixelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Formats a pixel value with at most two decimals, dropping trailing zeros. */
function formatNumber(value: number): string {
  return String(Number(value.toFixed(2)));
}

function cellPixels(cell: MapCell, geometry: MapGeometry): PixelBox {
  const bounds = tileRectToWorld(cell.rect);
  return {
    x: geometry.originX + bounds.minX * geometry.pxPerTile,
    y: geometry.originY + bounds.minZ * geometry.pxPerTile,
    width: (bounds.maxX - bounds.minX) * geometry.pxPerTile,
    height: (bounds.maxZ - bounds.minZ) * geometry.pxPerTile,
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

function wrapText(text: string, charsPerLine: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= charsPerLine) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : [''];
}

function labelFontSize(cell: MapCell, box: PixelBox): number {
  if (cell.fontSize !== undefined) {
    return cell.fontSize;
  }
  if (box.width <= 100 && box.height <= 100) {
    return 8.5;
  }
  if (box.width <= 200 || box.height <= 100) {
    return 10;
  }
  return 12;
}

interface TextLine {
  text: string;
  fontSize: number;
  isHead: boolean;
}

function labelLines(cell: MapCell, box: PixelBox): TextLine[] {
  if (!cell.label) {
    return [];
  }
  const base = labelFontSize(cell, box);
  const parts = cell.note ? [cell.label, cell.note] : [cell.label];
  const lines: TextLine[] = [];
  for (const [index, part] of parts.entries()) {
    const isHead = index === 0;
    const fontSize = isHead ? base : Math.max(7, base - 1.5);
    const charsPerLine = Math.max(
      8,
      Math.floor((box.width - 10) / (fontSize * 0.57)),
    );
    for (const text of wrapText(part, charsPerLine)) {
      lines.push({ text, fontSize, isHead });
    }
  }
  return lines;
}

function renderLabel(
  cell: MapCell,
  box: PixelBox,
  geometry: MapGeometry,
): string {
  const lines = labelLines(cell, box);
  if (lines.length === 0) {
    return '';
  }
  const heights = lines.map((line) => line.fontSize * 1.28);
  const centerY =
    cell.labelZ !== undefined
      ? geometry.originY + cell.labelZ * geometry.pxPerTile
      : box.y + box.height / 2;
  const centerX =
    cell.labelX !== undefined
      ? geometry.originX + cell.labelX * geometry.pxPerTile
      : box.x + box.width / 2;
  let cursor = centerY - heights.reduce((sum, height) => sum + height, 0) / 2;
  const parts: string[] = [];
  lines.forEach((line, index) => {
    const lineHeight = heights[index] ?? line.fontSize * 1.28;
    const cls = line.isHead ? 'h' : 'n';
    parts.push(
      `      <text x="${formatNumber(centerX)}" y="${formatNumber(cursor + lineHeight / 2)}" class="${cls}" font-size="${formatNumber(line.fontSize)}">${escapeXml(line.text)}</text>\n`,
    );
    cursor += lineHeight;
  });
  return parts.join('');
}

function renderCell(cell: MapCell, geometry: MapGeometry): string {
  const box = cellPixels(cell, geometry);
  const style = KIND_STYLE[cell.kind];
  const opacity =
    style.fillOpacity === undefined
      ? ''
      : ` fill-opacity="${style.fillOpacity}"`;
  const label = renderLabel(cell, box, geometry);
  return (
    `    <g data-cell-id="${escapeXml(cell.id)}" class="k-${cell.kind}">\n` +
    `      <title>${escapeXml(cell.title)}</title>\n` +
    `      <rect x="${formatNumber(box.x)}" y="${formatNumber(box.y)}" width="${formatNumber(box.width)}" height="${formatNumber(box.height)}"${opacity}/>\n` +
    label +
    '    </g>\n'
  );
}

function renderGrid(geometry: MapGeometry): string {
  const lines: string[] = [];
  // Verticals follow the yard's 20 px offset: x = 20 + 100n, bold at 120 + 500k.
  const yardHeightPx = farmYardHeightPx(geometry);
  const majorOffset =
    geometry.originX + FARM_TILE_BOUNDS.minTX * geometry.pxPerTile + 120;
  for (let x = 20; x < geometry.width; x += geometry.pxPerTile) {
    const major = (x - majorOffset) % 500 === 0;
    lines.push(
      `    <line x1="${formatNumber(x)}" y1="0" x2="${formatNumber(x)}" y2="${yardHeightPx}" stroke-opacity="${major ? 0.34 : 0.16}" stroke-width="${major ? 0.9 : 0.6}"/>\n`,
    );
  }
  // Horizontals: y = 100n from the top edge, stopping at the bottom of the yard.
  const rowCount = Math.ceil(yardHeightPx / geometry.pxPerTile) + 6;
  for (let n = 1; n < rowCount; n += 1) {
    const y = n * geometry.pxPerTile;
    if (!(y > 0 && y < yardHeightPx)) continue;
    const major = n % 5 === 0;
    lines.push(
      `    <line x1="0" y1="${formatNumber(y)}" x2="${formatNumber(geometry.width)}" y2="${formatNumber(y)}" stroke-opacity="${major ? 0.34 : 0.16}" stroke-width="${major ? 0.9 : 0.6}"/>\n`,
    );
  }
  return lines.join('');
}

type LegendLineKind = 'head' | 'sub' | 'body' | 'gap';

interface LegendSection {
  text: string;
  kind: LegendLineKind;
}

function tilePixel(value: number, origin: number): number {
  return Math.round(origin + value * MAP_PIXELS_PER_TILE);
}

function tilePixelRange(from: number, to: number, origin: number): string {
  return `${tilePixel(from, origin)}–${tilePixel(to, origin)}`;
}

function legendSections(
  document: FarmMapDocument,
  geometry: MapGeometry,
): LegendSection[] {
  const yard = getFarmYardTiles();
  const fencePx = Math.round(document.fenceStripTiles * MAP_PIXELS_PER_TILE);
  const { originX, originY } = geometry;
  const yardMinX = tilePixel(FARM_TILE_BOUNDS.minTX, originX);
  const yardMaxX = tilePixel(FARM_TILE_BOUNDS.maxTX, originX);
  const yardMinY = tilePixel(FARM_TILE_BOUNDS.minTZ, originY);
  const yardMaxY = tilePixel(FARM_TILE_BOUNDS.maxTZ, originY);
  return [
    { text: 'EGG TOWER · MAP KEY', kind: 'head' },
    {
      text: `1 tile = ${MAP_PIXELS_PER_TILE} px · yard = ${yard.width} × ${yard.depth} tiles (x ${yardMinX}–${yardMaxX}, y ${yardMinY}–${yardMaxY}).`,
      kind: 'body',
    },
    {
      text: 'Unlabelled yard = walkable grass. Each cell states who can enter; “non-walkable” = the player cannot.',
      kind: 'body',
    },
    { text: '', kind: 'gap' },
    { text: 'COLOUR LEGEND', kind: 'sub' },
    {
      text: 'blue = terrain / buildings · green outline = wheat field · sand = dirt path · purple = purchase pad',
      kind: 'body',
    },
    {
      text: 'orange dashed = dynamic (parking, crosswalk) · green dashed = overlay on another cell (coop, pier, gates) · dark grey = fence',
      kind: 'body',
    },
    {
      text: `faint grid = 1 tile (100 px); darker grid lines every 5 tiles. Vertical lines follow the yard offset x = ${yardMinX} + 100n.`,
      kind: 'body',
    },
    { text: '', kind: 'gap' },
    { text: 'BOUNDARIES', kind: 'sub' },
    {
      text: `Fences and the truck gate are ${fencePx} px (${document.fenceStripTiles} tile) strips drawn off-grid: side strips sit between the jagged side apron and the yard; bottom strips cover the top ${fencePx} px of the pavement / crosswalk row. They block every actor.`,
      kind: 'body',
    },
    {
      text: 'Jagged side apron: seed-driven grass outside the west/east fence, 1–3 cells deep per farm row and always 4-connected to the farm; shrubs on about half the cells, occasional trees and one guaranteed east-side tree. Decorative, non-walkable. The north fence sits on the top strip of the wheat row; the road and pavement stretch 1 tile past the road-row apron on each end.',
      kind: 'body',
    },
    {
      text: 'Pavement = customers only, strictly left → right. Crosswalk = customers + truck; customers wait while the truck moves. Road = vehicles only.',
      kind: 'body',
    },
    {
      text: `Cattle area and chicken area are fenced with one 1×1 gate each (cattle gate at x ${tilePixelRange(CATTLE_GATE_TILE.tx, CATTLE_GATE_TILE.tx + 1, originX)}, y ${tilePixelRange(CATTLE_GATE_TILE.tz, CATTLE_GATE_TILE.tz + 1, originY)}; chicken gate at x ${tilePixelRange(CHICKEN_GATE_TILE.tx, CHICKEN_GATE_TILE.tx + 1, originX)}, y ${tilePixelRange(CHICKEN_GATE_TILE.tz, CHICKEN_GATE_TILE.tz + 1, originY)}). A yard gate is walkable for the player only — animals cannot pass it.`,
      kind: 'body',
    },
    { text: '', kind: 'gap' },
    { text: 'CELL RULES', kind: 'sub' },
    {
      text: 'Lamp post (1×1): the centre 50% (0.5 × 0.5 tile) becomes non-walkable once built.',
      kind: 'body',
    },
    {
      text: 'Wheat field (28×5): walkable; every tile is harvestable; movement speed is a flat 50% while inside the field.',
      kind: 'body',
    },
    {
      text: 'Chicken area: the 3×3 coop is an overlay inside the full 8×6 fenced perimeter; the yard is walkable, its fence is not; the player is teleported outside when the area is built.',
      kind: 'body',
    },
    {
      text: `Barn door: an 80 px visual opening in the barn-side fence (x ${tilePixelRange(BARN_DOOR_RECT.tx, BARN_DOOR_RECT.tx + BARN_DOOR_RECT.tw, originX)}, y ${tilePixel(BARN_DOOR_RECT.tz + BARN_DOOR_RECT.td / 2, originY)}) where the barn opens onto the cattle area; it does not change walkability — the 1×1 cattle gate is the player's entry.`,
      kind: 'body',
    },
    {
      text: 'Pier: 4×1 overlay — 1 tile on the bank + 3 tiles over the pond; walkable only while built.',
      kind: 'body',
    },
    {
      text: '“Requires X” = purchasable once X exists.  “lvl N–M” = upgrade track across those levels.  “Purchase pad” = floor pad stood on to buy.  “Employee” = one-time hire.',
      kind: 'body',
    },
  ];
}

const LEGEND_FONT_SIZE = 10.5;
const LEGEND_LINE_HEIGHT = 14.5;
const LEGEND_WIDTH = 560;
const LEGEND_PAD = 14;

function legendLineHeight(kind: LegendLineKind): number {
  switch (kind) {
    case 'gap':
      return 8;
    case 'head':
      return 20;
    case 'sub':
      return 18;
    default:
      return LEGEND_LINE_HEIGHT;
  }
}

interface PlacedLegendLine {
  text: string;
  fontSize: number;
  kind: LegendLineKind;
}

function layoutLegend(
  document: FarmMapDocument,
  geometry: MapGeometry,
): {
  lines: PlacedLegendLine[];
  height: number;
} {
  const charsPerLine = Math.floor(
    (LEGEND_WIDTH - 2 * LEGEND_PAD) / (LEGEND_FONT_SIZE * 0.56),
  );
  const lines: PlacedLegendLine[] = [];
  for (const section of legendSections(document, geometry)) {
    if (section.kind === 'body') {
      for (const text of wrapText(section.text, charsPerLine)) {
        lines.push({ text, fontSize: LEGEND_FONT_SIZE, kind: 'body' });
      }
      continue;
    }
    const fontSize =
      section.kind === 'head' ? 13 : section.kind === 'sub' ? 11.5 : 0;
    lines.push({ text: section.text, fontSize, kind: section.kind });
  }
  const height =
    lines.reduce((sum, line) => sum + legendLineHeight(line.kind), 0) +
    2 * LEGEND_PAD;
  return { lines, height };
}

function renderLegend(
  document: FarmMapDocument,
  geometry: MapGeometry,
): string {
  const x0 = 20;
  const y0 = 20;
  const { lines, height } = layoutLegend(document, geometry);
  const parts = [
    '  <g id="legend">\n',
    `    <rect x="${x0}" y="${y0}" width="${LEGEND_WIDTH}" height="${formatNumber(height)}" rx="6" fill="#ffffff" fill-opacity="0.92" stroke="#b9c5d6"/>\n`,
  ];
  let cursor = y0 + LEGEND_PAD;
  for (const line of lines) {
    const lineHeight = legendLineHeight(line.kind);
    if (line.text) {
      const baseline = cursor + lineHeight / 2;
      const x = x0 + LEGEND_PAD;
      if (line.kind === 'head') {
        parts.push(
          `    <text x="${x}" y="${formatNumber(baseline)}" class="h l" font-size="${formatNumber(line.fontSize)}">${escapeXml(line.text)}</text>\n`,
        );
      } else if (line.kind === 'sub') {
        parts.push(
          `    <text x="${x}" y="${formatNumber(baseline)}" class="h l" font-size="${formatNumber(line.fontSize)}" fill-opacity="0.72">${escapeXml(line.text)}</text>\n`,
        );
      } else {
        parts.push(
          `    <text x="${x}" y="${formatNumber(baseline)}" class="l" font-size="${formatNumber(line.fontSize)}">${escapeXml(line.text)}</text>\n`,
        );
      }
    }
    cursor += lineHeight;
  }
  parts.push('  </g>\n');
  return parts.join('');
}

const KIND_CSS = MAP_KIND_ORDER.map((kind) => {
  const style = KIND_STYLE[kind];
  const dash = style.dash ? ` stroke-dasharray: ${style.dash};` : '';
  return `    .k-${kind} rect { fill: ${style.fill}; stroke: ${style.stroke}; stroke-width: ${style.width};${dash} }`;
}).join('\n');

/** Renders the complete SVG for a farm map document. */
export function renderFarmMapSvg(
  document: FarmMapDocument = buildFarmMapDocument(),
): string {
  const geometry = getMapGeometry(document);
  const ordered = document.cells
    .map((cell, index) => ({ cell, index }))
    .sort((a, b) => {
      const rank =
        MAP_KIND_ORDER.indexOf(a.cell.kind) -
        MAP_KIND_ORDER.indexOf(b.cell.kind);
      if (rank !== 0) return rank;
      return (
        a.cell.rect.tz - b.cell.rect.tz ||
        a.cell.rect.tx - b.cell.rect.tx ||
        a.index - b.index
      );
    });
  const body = ordered.map(({ cell }) => renderCell(cell, geometry)).join('');
  const legend = renderLegend(document, geometry);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${geometry.width}" height="${geometry.height}" viewBox="0 0 ${geometry.width} ${geometry.height}" role="img" aria-labelledby="map-title map-desc">\n` +
    '  <title id="map-title">Egg Tower farm map</title>\n' +
    `  <desc id="map-desc">Tile-based layout of the Egg Tower farm, ${MAP_PIXELS_PER_TILE} px per tile. See the legend in the upper-left corner for colours and shared rules.</desc>\n` +
    '  <style>\n' +
    '    text { font-family: Helvetica, Arial, sans-serif; fill: #1B1F24; text-anchor: middle; dominant-baseline: central; }\n' +
    '    text.h { font-weight: 700; }\n' +
    '    text.n { fill-opacity: 0.8; font-weight: 400; }\n' +
    '    text.l { text-anchor: start; }\n' +
    KIND_CSS +
    '\n  </style>\n' +
    '  <rect width="100%" height="100%" fill="#ffffff" />\n' +
    '  <g id="map">\n' +
    body +
    '  </g>\n' +
    '  <g id="grid" fill="none" stroke="#1B1F24" stroke-width="0.6" stroke-opacity="0.16">\n' +
    renderGrid(geometry) +
    '  </g>\n' +
    legend +
    '</svg>\n'
  );
}
