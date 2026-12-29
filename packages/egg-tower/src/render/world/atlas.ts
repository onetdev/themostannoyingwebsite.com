import { mulberry32 } from '@maw/utils/random';
import * as THREE from 'three';
import { renderConfig } from '#/config';

import type { SurfaceType } from '#/game';

/**
 * Procedural texture atlas for the merged island mesh. One small canvas holds
 * a top tile per surface type plus a per-surface lip and cross-section ("base")
 * tile for the perimeter walls, so the slab's under-faces match whatever the
 * cell's surface is (grass → rooty soil, road → asphalt over gravel, etc.).
 * Seeded so the island looks the same every load.
 *
 * Atlas layout (6 columns × 3 rows, each tile 256 px):
 *   row 0: top tiles     grass, dirt, path_with_rocks, sidewalk, road, water
 *   row 1: lip tiles     grass, dirt, path_with_rocks, sidewalk, road, water
 *   row 2: base strata   grass, dirt, path_with_rocks, sidewalk, road, water
 */

const SURFACES: readonly SurfaceType[] = [
  'grass',
  'dirt',
  'path_with_rocks',
  'sidewalk',
  'road',
  'water',
];

export type AtlasSlot =
  SurfaceType | `lip_${SurfaceType}` | `base_${SurfaceType}`;

function columnOf(surface: SurfaceType): number {
  return SURFACES.indexOf(surface);
}

function slotIndex(slot: AtlasSlot): number {
  if (slot.startsWith('lip_')) {
    return renderConfig.atlas.columns + columnOf(slot.slice(4) as SurfaceType);
  }
  if (slot.startsWith('base_')) {
    return (
      renderConfig.atlas.columns * 2 + columnOf(slot.slice(5) as SurfaceType)
    );
  }
  return columnOf(slot as SurfaceType);
}

export interface AtlasUV {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

/** Returns the atlas rectangle for a surface top tile. */
export function surfaceUV(surface: SurfaceType): AtlasUV {
  return slotUV(surface);
}

/** Returns the per-surface wall tiles: a thin lip band and a full strata base. */
export function sideUV(surface: SurfaceType): { lip: AtlasUV; base: AtlasUV } {
  return {
    lip: slotUV(`lip_${surface}`),
    base: slotUV(`base_${surface}`),
  };
}

function slotUV(slot: AtlasSlot): AtlasUV {
  const index = slotIndex(slot);
  const col = index % renderConfig.atlas.columns;
  const row = Math.floor(index / renderConfig.atlas.columns);
  // V grows upward in three.js UV space, but canvas rows grow downward, so
  // flip the row index when converting to V.
  const u0 = col / renderConfig.atlas.columns;
  const u1 = (col + 1) / renderConfig.atlas.columns;
  const v0 = 1 - (row + 1) / renderConfig.atlas.rows;
  const v1 = 1 - row / renderConfig.atlas.rows;
  return { u0, v0, u1, v1 };
}

const COLORS = {
  grass: '#79a64b',
  dirt: '#b9925c',
  sidewalk: '#d9d3c4',
  road: '#7c8084',
  water: '#58a7c8',
  rock: '#8a7c68',
  deepDirt: '#6b4f34',
  subsoil: '#9c7448',
  rootSoil: '#7d5a35',
  gravel: '#a39b8a',
  asphaltEdge: '#5d6165',
  concreteEdge: '#c5bfb1',
  sand: '#c9b98c',
} as const;

function shade(hex: string, amount: number): string {
  const color = new THREE.Color(hex);
  color.offsetHSL(0, 0, amount);
  return `#${color.getHexString()}`;
}

function hasCanvas2d(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  return typeof (document as Document).defaultView !== 'undefined';
}

interface TileContext {
  ctx: CanvasRenderingContext2D;
  random: () => number;
  originX: number;
  originY: number;
  size: number;
}

interface SpeckleOptions {
  count: number;
  colors: readonly string[];
  minRadius: number;
  maxRadius: number;
}

function drawSpeckles(
  { ctx, random, originX, originY, size }: TileContext,
  { count, colors, minRadius, maxRadius }: SpeckleOptions,
): void {
  for (let index = 0; index < count; index += 1) {
    ctx.fillStyle = colors[Math.floor(random() * colors.length)] ?? '#000';
    ctx.globalAlpha = 0.25 + random() * 0.35;
    const radius = minRadius + random() * (maxRadius - minRadius);
    ctx.beginPath();
    ctx.arc(
      originX + random() * size,
      originY + random() * size,
      radius,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Draws a filled rectangle using tile-relative vertical fractions (0 = top). */
function band(
  { ctx, originX, originY, size }: TileContext,
  color: string,
  from: number,
  to: number,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(originX, originY + size * from, size, size * (to - from));
}

function drawGrassTile(tile: TileContext): void {
  const { ctx, random, originX, originY, size } = tile;
  band(tile, COLORS.grass, 0, 1);
  drawSpeckles(tile, {
    count: 18,
    colors: [shade(COLORS.grass, 0.06), shade(COLORS.grass, -0.07)],
    minRadius: 14,
    maxRadius: 34,
  });
  for (let index = 0; index < 90; index += 1) {
    const x = originX + random() * size;
    const y = originY + random() * size;
    ctx.strokeStyle =
      random() > 0.5 ? shade(COLORS.grass, 0.14) : shade(COLORS.grass, -0.14);
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (random() - 0.5) * 5, y - 4 - random() * 5);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawDirtTile(tile: TileContext, rocky: boolean): void {
  band(tile, COLORS.dirt, 0, 1);
  drawSpeckles(tile, {
    count: 26,
    colors: [shade(COLORS.dirt, 0.08), shade(COLORS.dirt, -0.1)],
    minRadius: 8,
    maxRadius: 22,
  });
  if (rocky) {
    for (let index = 0; index < 16; index += 1) {
      const { ctx, random, originX, originY, size } = tile;
      const x = originX + random() * size;
      const y = originY + random() * size;
      const r = 8 + random() * 14;
      ctx.fillStyle = random() > 0.5 ? COLORS.rock : shade(COLORS.rock, 0.12);
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
      ctx.closePath();
      ctx.fill();
    }
    tile.ctx.globalAlpha = 1;
  }
}

function drawSidewalkTile(tile: TileContext): void {
  const { ctx, originX, originY, size } = tile;
  band(tile, COLORS.sidewalk, 0, 1);
  drawSpeckles(tile, {
    count: 30,
    colors: [shade(COLORS.sidewalk, -0.06), shade(COLORS.sidewalk, 0.08)],
    minRadius: 2,
    maxRadius: 5,
  });
  ctx.strokeStyle = shade(COLORS.sidewalk, -0.2);
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(originX, originY + size / 2);
  ctx.lineTo(originX + size, originY + size / 2);
  ctx.moveTo(originX + size / 2, originY);
  ctx.lineTo(originX + size / 2, originY + size);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawRoadTile(tile: TileContext): void {
  band(tile, COLORS.road, 0, 1);
  drawSpeckles(tile, {
    count: 40,
    colors: [shade(COLORS.road, 0.08), shade(COLORS.road, -0.1)],
    minRadius: 2,
    maxRadius: 6,
  });
}

function drawWaterTile(tile: TileContext): void {
  const { ctx, random, originX, originY, size } = tile;
  band(tile, COLORS.water, 0, 1);
  for (let index = 0; index < 12; index += 1) {
    const y = originY + random() * size;
    ctx.strokeStyle =
      random() > 0.5 ? shade(COLORS.water, 0.12) : shade(COLORS.water, -0.1);
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(originX, y);
    ctx.bezierCurveTo(
      originX + size * 0.33,
      y + (random() - 0.5) * 18,
      originX + size * 0.66,
      y + (random() - 0.5) * 18,
      originX + size,
      y,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/**
 * Per-surface wall profile: the thin lip band (an edge of the surface material)
 * and the cross-section below it (the surface's own edge, its substrate, then
 * the shared rock seam and deep dirt base).
 */
interface SideProfile {
  lip: string;
  lipFlecks: readonly string[];
  edge: string;
  edgeFlecks: readonly string[];
  /** Fraction of the base tile taken by the surface's own edge layer. */
  edgeFraction: number;
  substrate: string;
  substrateFlecks: readonly string[];
  /** Fraction of the base tile where the shared rock seam begins. */
  rockStart: number;
}

const SIDE_PROFILES: Record<SurfaceType, SideProfile> = {
  grass: {
    lip: COLORS.grass,
    lipFlecks: [shade(COLORS.grass, 0.1), shade(COLORS.grass, -0.12)],
    edge: COLORS.rootSoil,
    edgeFlecks: [shade(COLORS.rootSoil, 0.1), shade(COLORS.rootSoil, -0.12)],
    edgeFraction: 0.34,
    substrate: COLORS.subsoil,
    substrateFlecks: [shade(COLORS.subsoil, 0.08), shade(COLORS.subsoil, -0.1)],
    rockStart: 0.62,
  },
  dirt: {
    lip: COLORS.dirt,
    lipFlecks: [shade(COLORS.dirt, 0.08), shade(COLORS.dirt, -0.1)],
    edge: COLORS.dirt,
    edgeFlecks: [shade(COLORS.dirt, 0.08), shade(COLORS.dirt, -0.1)],
    edgeFraction: 0.56,
    substrate: COLORS.subsoil,
    substrateFlecks: [shade(COLORS.subsoil, 0.08), shade(COLORS.subsoil, -0.1)],
    rockStart: 0.62,
  },
  path_with_rocks: {
    lip: COLORS.dirt,
    lipFlecks: [COLORS.rock, shade(COLORS.rock, 0.12)],
    edge: shade(COLORS.dirt, -0.06),
    edgeFlecks: [COLORS.rock, shade(COLORS.dirt, -0.18)],
    edgeFraction: 0.44,
    substrate: COLORS.rock,
    substrateFlecks: [shade(COLORS.rock, 0.12), shade(COLORS.rock, -0.14)],
    rockStart: 0.62,
  },
  sidewalk: {
    lip: COLORS.sidewalk,
    lipFlecks: [shade(COLORS.sidewalk, -0.08), shade(COLORS.sidewalk, 0.08)],
    edge: COLORS.concreteEdge,
    edgeFlecks: [
      shade(COLORS.concreteEdge, -0.1),
      shade(COLORS.concreteEdge, 0.08),
    ],
    edgeFraction: 0.2,
    substrate: COLORS.gravel,
    substrateFlecks: [shade(COLORS.gravel, 0.1), shade(COLORS.gravel, -0.12)],
    rockStart: 0.62,
  },
  road: {
    lip: COLORS.asphaltEdge,
    lipFlecks: [
      shade(COLORS.asphaltEdge, 0.1),
      shade(COLORS.asphaltEdge, -0.1),
    ],
    edge: COLORS.asphaltEdge,
    edgeFlecks: [
      shade(COLORS.asphaltEdge, 0.08),
      shade(COLORS.asphaltEdge, -0.1),
    ],
    edgeFraction: 0.24,
    substrate: COLORS.gravel,
    substrateFlecks: [shade(COLORS.gravel, 0.1), shade(COLORS.gravel, -0.12)],
    rockStart: 0.62,
  },
  water: {
    lip: COLORS.water,
    lipFlecks: [shade(COLORS.water, 0.12), shade(COLORS.water, -0.1)],
    edge: COLORS.sand,
    edgeFlecks: [shade(COLORS.sand, 0.08), shade(COLORS.sand, -0.1)],
    edgeFraction: 0.3,
    substrate: COLORS.subsoil,
    substrateFlecks: [shade(COLORS.subsoil, 0.08), shade(COLORS.subsoil, -0.1)],
    rockStart: 0.62,
  },
};

function drawLipTile(tile: TileContext, surface: SurfaceType): void {
  const profile = SIDE_PROFILES[surface];
  band(tile, profile.lip, 0, 1);
  drawSpeckles(tile, {
    count: 14,
    colors: profile.lipFlecks,
    minRadius: 4,
    maxRadius: 12,
  });
}

function drawBaseTile(tile: TileContext, surface: SurfaceType): void {
  const profile = SIDE_PROFILES[surface];
  // Surface's own edge layer at the top, its substrate below, then the shared
  // rock seam and deep dirt base for every surface.
  band(tile, profile.edge, 0, profile.edgeFraction);
  drawSpeckles(tile, {
    count: 18,
    colors: profile.edgeFlecks,
    minRadius: 3,
    maxRadius: 9,
  });
  band(tile, profile.substrate, profile.edgeFraction, profile.rockStart);
  drawSpeckles(tile, {
    count: 16,
    colors: profile.substrateFlecks,
    minRadius: 3,
    maxRadius: 10,
  });
  band(tile, COLORS.rock, profile.rockStart, 0.86);
  drawSpeckles(tile, {
    count: 12,
    colors: [shade(COLORS.rock, 0.1), shade(COLORS.rock, -0.12)],
    minRadius: 3,
    maxRadius: 8,
  });
  band(tile, COLORS.deepDirt, 0.86, 1);
}

/**
 * Paints the full atlas onto a canvas. In non-DOM runs (Jest node, GLB export)
 * the canvas cannot be created; callers get `null` and the island falls back
 * to vertex-coloured geometry (the UVs still line up with a blank atlas).
 */
export function createAtlasCanvas(seed = 1337): HTMLCanvasElement | null {
  if (!hasCanvas2d()) {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = renderConfig.atlas.tileSize * renderConfig.atlas.columns;
  canvas.height = renderConfig.atlas.tileSize * renderConfig.atlas.rows;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }
  const random = mulberry32(seed);
  const size = renderConfig.atlas.tileSize;
  const tileAt = (slot: AtlasSlot): TileContext => {
    const index = slotIndex(slot);
    return {
      ctx,
      random,
      originX: (index % renderConfig.atlas.columns) * size,
      originY: Math.floor(index / renderConfig.atlas.columns) * size,
      size,
    };
  };
  drawGrassTile(tileAt('grass'));
  drawDirtTile(tileAt('dirt'), false);
  drawDirtTile(tileAt('path_with_rocks'), true);
  drawSidewalkTile(tileAt('sidewalk'));
  drawRoadTile(tileAt('road'));
  drawWaterTile(tileAt('water'));
  for (const surface of SURFACES) {
    drawLipTile(tileAt(`lip_${surface}`), surface);
    drawBaseTile(tileAt(`base_${surface}`), surface);
  }
  return canvas;
}

export function createAtlasTexture(seed = 1337): THREE.CanvasTexture | null {
  const canvas = createAtlasCanvas(seed);
  if (!canvas) {
    return null;
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
