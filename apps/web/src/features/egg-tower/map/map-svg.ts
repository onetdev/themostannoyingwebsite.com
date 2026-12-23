import { tileRectToWorld } from '../game/layout/grid';
import {
  buildFarmMapDocument,
  type FarmMapDocument,
  getFarmYardTiles,
  type MapCell,
  type MapCellKind,
} from './map-document';

/** Pixels per world tile in the exported drawing. */
export const MAP_PIXELS_PER_TILE = 100;

/** Map kind → fill/stroke style, keyed exactly like the document kinds. */
const KIND_STYLE: Record<
  MapCellKind,
  {
    fill: string;
    stroke: string;
    width: number;
    dash?: string;
    fillOpacity?: number;
  }
> = {
  terrain: { fill: '#eaf2ff', stroke: '#9fbbe6', width: 1 },
  field: { fill: '#f2f8e9', stroke: '#a9cf7f', width: 1 },
  path: { fill: '#fbf1dc', stroke: '#d3b278', width: 1 },
  building: { fill: '#dbe7fb', stroke: '#7091d0', width: 1.5 },
  pad: { fill: '#eee8ff', stroke: '#9b86dd', width: 1 },
  dynamic: { fill: '#fff0dd', stroke: '#d8985a', width: 1, dash: '6 4' },
  overlay: { fill: '#e2fbee', stroke: '#4fab7a', width: 1, dash: '4 3' },
  fence: {
    fill: '#5c6675',
    stroke: '#3f4753',
    width: 1,
    fillOpacity: 0.78,
  },
  gate: { fill: '#fff4d6', stroke: '#c89a3a', width: 1.4, dash: '4 3' },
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

function cellPixels(cell: MapCell, geometry: MapGeometry) {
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
    .replace(/"/g, '&quot;');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : [text];
}

interface LabelOptions {
  cell: MapCell;
  box: { x: number; y: number; width: number; height: number };
}

function labelLines(options: LabelOptions): string {
  const { cell, box } = options;
  if (!cell.label) {
    return '';
  }
  const base =
    box.width <= 100 && box.height <= 100
      ? 8.5
      : box.width <= 200 || box.height <= 100
        ? 10
        : 12;
  const maxChars = Math.max(8, Math.floor((box.width - 10) / (base * 0.57)));
  const lines = wrapText(cell.label, maxChars);
  const noteLines = cell.note
    ? wrapText(
        cell.note,
        Math.max(8, Math.floor((box.width - 10) / ((base - 1.5) * 0.57))),
      )
    : [];
  const lineHeight = base * 1.28;
  const noteHeight = (base - 1.5) * 1.3;
  const blockHeight = lines.length * lineHeight + noteLines.length * noteHeight;
  // A covered middle (coop house, truck gate) pushes the label to a free edge.
  const centerY = box.y + box.height / 2;
  const anchorY =
    cell.labelAlign === 'north'
      ? box.y + lineHeight
      : cell.labelAlign === 'south'
        ? box.y + box.height - blockHeight
        : centerY - blockHeight / 2;
  const centerX = box.x + box.width / 2;
  const parts: string[] = [];
  let cursor = anchorY;
  for (const line of lines) {
    parts.push(
      `      <text x="${centerX.toFixed(2)}" y="${cursor.toFixed(2)}" class="h" font-size="${base}">${escapeXml(line)}</text>`,
    );
    cursor += lineHeight;
  }
  for (const line of noteLines) {
    parts.push(
      `      <text x="${centerX.toFixed(2)}" y="${cursor.toFixed(2)}" class="n" font-size="${(base - 1.5).toFixed(1)}">${escapeXml(line)}</text>`,
    );
    cursor += noteHeight;
  }
  return parts.length > 0 ? `${parts.join('\n')}\n` : '';
}

function renderCell(cell: MapCell, geometry: MapGeometry): string {
  const box = cellPixels(cell, geometry);
  const style = KIND_STYLE[cell.kind];
  const opacity =
    style.fillOpacity === undefined
      ? ''
      : ` fill-opacity="${style.fillOpacity}"`;
  const dataSize = `${box.width.toFixed(2)}x${box.height.toFixed(2)}`;
  const label = labelLines({ cell, box });
  return [
    `    <g data-cell-id="${escapeXml(cell.id)}" data-cell-kind="${cell.kind}" data-cell-size="${dataSize}" class="k-${cell.kind}">`,
    `      <title>${escapeXml(cell.title)}</title>`,
    `      <rect x="${box.x.toFixed(2)}" y="${box.y.toFixed(2)}" width="${box.width.toFixed(2)}" height="${box.height.toFixed(2)}"${opacity}/>`,
    label.trimEnd(),
    '    </g>',
  ]
    .filter((line) => line.length > 0)
    .join('\n');
}

function renderGrid(geometry: MapGeometry, document: FarmMapDocument): string {
  const lines: string[] = [];
  const { minTX, maxTX, minTZ, maxTZ } = document.extents;
  for (let n = Math.ceil(minTX); n <= Math.floor(maxTX); n += 1) {
    const x = geometry.originX + n * geometry.pxPerTile;
    const major = n % 5 === 0;
    lines.push(
      `    <line x1="${x}" y1="0" x2="${x}" y2="${geometry.height}" stroke-opacity="${major ? 0.34 : 0.16}" stroke-width="${major ? 0.9 : 0.6}"/>`,
    );
  }
  for (let n = Math.ceil(minTZ); n <= Math.floor(maxTZ); n += 1) {
    const y = geometry.originY + n * geometry.pxPerTile;
    const major = n % 5 === 0;
    lines.push(
      `    <line x1="0" y1="${y}" x2="${geometry.width}" y2="${y}" stroke-opacity="${major ? 0.34 : 0.16}" stroke-width="${major ? 0.9 : 0.6}"/>`,
    );
  }
  return lines.join('\n');
}

type LegendLineKind = 'head' | 'sub' | 'body';

interface LegendLine {
  text: string;
  kind: LegendLineKind;
}

const LEGEND_LAYOUT = {
  x0: 20,
  y0: 20,
  width: 620,
  pad: 14,
  charWidth: 5.6,
} as const;

function legendLines(document: FarmMapDocument): LegendLine[] {
  const yard = getFarmYardTiles();
  const fence = document.fenceStripTiles;
  const spanX = Math.round(document.extents.maxTX - document.extents.minTX);
  const spanZ = Math.round(document.extents.maxTZ - document.extents.minTZ);
  return [
    { text: 'EGG TOWER · MAP KEY', kind: 'head' },
    {
      text: `1 tile = ${MAP_PIXELS_PER_TILE} px · farm yard = ${yard.width} × ${yard.depth} tiles · drawing spans ${spanX} × ${spanZ} tiles.`,
      kind: 'body',
    },
    {
      text: 'Every rectangle below is generated from the runtime tile map, so this sheet always matches the simulated farm.',
      kind: 'body',
    },
    { text: 'COLOURS', kind: 'sub' },
    {
      text: 'blue = terrain / buildings · green = wheat field · sand = dirt path · purple = purchase pad · orange dashed = dynamic.',
      kind: 'body',
    },
    {
      text: 'green dashed = overlay inside another cell · dark grey = fence · pale dashed = gate. Faint grid = 1 tile; darker lines every 5 tiles.',
      kind: 'body',
    },
    { text: 'RULES', kind: 'sub' },
    {
      text: `Fences and the truck gate are ${fence} tile (${fence * MAP_PIXELS_PER_TILE} px) strips drawn off-grid.`,
      kind: 'body',
    },
    {
      text: 'Dirt paths are the only walkable dirt. Purchase pads, gates and service points sit beside the dirt and are served from the nearest reachable dirt cell.',
      kind: 'body',
    },
    {
      text: 'The chicken area and dairy pasture are fenced yards with one player-only gate each; animals never pass a yard gate.',
      kind: 'body',
    },
    { text: '', kind: 'body' },
  ];
}

/** Flow-wraps the legend lines into y positions and returns the total height. */
function layoutLegend(lines: readonly LegendLine[]): {
  placed: { text: string; kind: LegendLineKind; y: number }[];
  height: number;
} {
  const maxChars = Math.floor(
    (LEGEND_LAYOUT.width - 2 * LEGEND_LAYOUT.pad) / LEGEND_LAYOUT.charWidth,
  );
  const placed: { text: string; kind: LegendLineKind; y: number }[] = [];
  let cursor = LEGEND_LAYOUT.y0 + LEGEND_LAYOUT.pad;
  for (const line of lines) {
    if (line.kind !== 'body') {
      const step = line.kind === 'head' ? 22 : 18;
      placed.push({ ...line, y: cursor + (line.kind === 'head' ? 10 : 8) });
      cursor += step;
      continue;
    }
    if (line.text.length === 0) {
      cursor += 8;
      continue;
    }
    for (const wrapped of wrapText(line.text, maxChars)) {
      placed.push({ text: wrapped, kind: 'body', y: cursor + 7 });
      cursor += 14.5;
    }
  }
  return { placed, height: cursor + LEGEND_LAYOUT.pad - LEGEND_LAYOUT.y0 };
}

function renderLegendLine(line: {
  text: string;
  kind: LegendLineKind;
  y: number;
}): string {
  const { x0, pad } = LEGEND_LAYOUT;
  const classes =
    line.kind === 'head'
      ? ' class="h l"'
      : line.kind === 'sub'
        ? ' class="h l" fill-opacity="0.72"'
        : ' class="l"';
  const size = line.kind === 'body' ? 10.5 : 12.5;
  return `    <text x="${x0 + pad}" y="${line.y.toFixed(1)}"${classes} font-size="${size}">${escapeXml(line.text)}</text>`;
}

function renderLegend(document: FarmMapDocument): {
  svg: string;
  height: number;
} {
  const { x0, y0, width } = LEGEND_LAYOUT;
  const { placed, height } = layoutLegend(legendLines(document));
  const parts = [
    '  <g id="legend">',
    `    <rect x="${x0}" y="${y0}" width="${width}" height="${height.toFixed(0)}" rx="6" fill="#ffffff" fill-opacity="0.92" stroke="#b9c5d6"/>`,
    ...placed.map(renderLegendLine),
    '  </g>',
  ];
  return { svg: parts.join('\n'), height };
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
  const ordered = [...document.cells].sort((a, b) => {
    const rank =
      MAP_KIND_ORDER.indexOf(a.kind) - MAP_KIND_ORDER.indexOf(b.kind);
    if (rank !== 0) return rank;
    return a.rect.tz - b.rect.tz || a.rect.tx - b.rect.tx;
  });
  const body = ordered.map((cell) => renderCell(cell, geometry)).join('\n');
  const legend = renderLegend(document);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${geometry.width}" height="${geometry.height}" viewBox="0 0 ${geometry.width} ${geometry.height}" role="img" aria-labelledby="map-title map-desc">
  <title id="map-title">Egg Tower farm map</title>
  <desc id="map-desc">Tile-based layout of the Egg Tower farm, ${MAP_PIXELS_PER_TILE} px per tile. See the legend in the upper-left corner for colours and shared rules.</desc>
  <style>
    text { font-family: Helvetica, Arial, sans-serif; fill: #1B1F24; text-anchor: middle; dominant-baseline: central; }
    text.h { font-weight: 700; }
    text.n { fill-opacity: 0.8; font-weight: 400; }
    text.l { text-anchor: start; }
${KIND_CSS}
  </style>
  <rect width="100%" height="100%" fill="#ffffff" />
  <g id="map">
${body}
  </g>
  <g id="grid" fill="none" stroke="#1B1F24" stroke-width="0.6" stroke-opacity="0.16">
${renderGrid(geometry, document)}
  </g>
${legend.svg}
</svg>
`;
}
