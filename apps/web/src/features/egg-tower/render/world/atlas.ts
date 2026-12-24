import { mulberry32 } from '@maw/utils/random';
import * as THREE from 'three';
import type { SurfaceType } from '../../game';

/**
 * Procedural texture atlas for the merged island mesh. One small canvas holds
 * a tile per surface type (top faces) plus the dirt/rock cross-section tile
 * used on the perimeter walls. Seeded so the island looks the same every load.
 *
 * Atlas layout (4 columns × 2 rows, each tile 256 px):
 *   0 grass        1 dirt         2 path_with_rocks   3 sidewalk
 *   4 road         5 water        6 side (dirt/rock)  7 lip (turf band)
 */

export const ATLAS_TILE_SIZE = 256;
export const ATLAS_COLUMNS = 4;
export const ATLAS_ROWS = 2;

export type AtlasSlot =
  | 'grass'
  | 'dirt'
  | 'path_with_rocks'
  | 'sidewalk'
  | 'road'
  | 'water'
  | 'side'
  | 'lip';

const SLOT_INDEX: Record<AtlasSlot, number> = {
  grass: 0,
  dirt: 1,
  path_with_rocks: 2,
  sidewalk: 3,
  road: 4,
  water: 5,
  side: 6,
  lip: 7,
};

const SURFACE_SLOT: Record<SurfaceType, AtlasSlot> = {
  grass: 'grass',
  dirt: 'dirt',
  path_with_rocks: 'path_with_rocks',
  sidewalk: 'sidewalk',
  road: 'road',
  water: 'water',
};

export interface AtlasUV {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

/** Returns the atlas rectangle for a surface top tile. */
export function surfaceUV(surface: SurfaceType): AtlasUV {
  return slotUV(SURFACE_SLOT[surface]);
}

/** Returns the atlas rectangle for the side dirt/rock or lip tile. */
export function detailUV(slot: 'side' | 'lip'): AtlasUV {
  return slotUV(slot);
}

function slotUV(slot: AtlasSlot): AtlasUV {
  const index = SLOT_INDEX[slot];
  const col = index % ATLAS_COLUMNS;
  const row = Math.floor(index / ATLAS_COLUMNS);
  // V grows upward in three.js UV space, but canvas rows grow downward, so
  // flip the row index when converting to V.
  const u0 = col / ATLAS_COLUMNS;
  const u1 = (col + 1) / ATLAS_COLUMNS;
  const v0 = 1 - (row + 1) / ATLAS_ROWS;
  const v1 = 1 - row / ATLAS_ROWS;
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

function drawGrassTile({
  ctx,
  random,
  originX,
  originY,
  size,
}: TileContext): void {
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(originX, originY, size, size);
  drawSpeckles(
    { ctx, random, originX, originY, size },
    {
      count: 18,
      colors: [shade(COLORS.grass, 0.06), shade(COLORS.grass, -0.07)],
      minRadius: 14,
      maxRadius: 34,
    },
  );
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

function drawDirtTile(
  { ctx, random, originX, originY, size }: TileContext,
  rocky: boolean,
): void {
  ctx.fillStyle = COLORS.dirt;
  ctx.fillRect(originX, originY, size, size);
  drawSpeckles(
    { ctx, random, originX, originY, size },
    {
      count: 26,
      colors: [shade(COLORS.dirt, 0.08), shade(COLORS.dirt, -0.1)],
      minRadius: 8,
      maxRadius: 22,
    },
  );
  if (rocky) {
    // Scatter angular stone flecks for the rocky path variant.
    for (let index = 0; index < 16; index += 1) {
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
    ctx.globalAlpha = 1;
  }
}

function drawSidewalkTile({
  ctx,
  random,
  originX,
  originY,
  size,
}: TileContext): void {
  ctx.fillStyle = COLORS.sidewalk;
  ctx.fillRect(originX, originY, size, size);
  drawSpeckles(
    { ctx, random, originX, originY, size },
    {
      count: 30,
      colors: [shade(COLORS.sidewalk, -0.06), shade(COLORS.sidewalk, 0.08)],
      minRadius: 2,
      maxRadius: 5,
    },
  );
  // Tile seams across the slab.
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

function drawRoadTile({
  ctx,
  random,
  originX,
  originY,
  size,
}: TileContext): void {
  ctx.fillStyle = COLORS.road;
  ctx.fillRect(originX, originY, size, size);
  drawSpeckles(
    { ctx, random, originX, originY, size },
    {
      count: 40,
      colors: [shade(COLORS.road, 0.08), shade(COLORS.road, -0.1)],
      minRadius: 2,
      maxRadius: 6,
    },
  );
}

function drawWaterTile({
  ctx,
  random,
  originX,
  originY,
  size,
}: TileContext): void {
  ctx.fillStyle = COLORS.water;
  ctx.fillRect(originX, originY, size, size);
  // Soft ripple bands.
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

function drawSideTile({
  ctx,
  random,
  originX,
  originY,
  size,
}: TileContext): void {
  // Vertical strata: deep dirt base, rock seam, dirt wall top.
  const rockTop = originY + size * 0.62;
  const baseTop = originY + size * 0.86;
  ctx.fillStyle = COLORS.dirt;
  ctx.fillRect(originX, originY, size, size);
  drawSpeckles(
    { ctx, random, originX, originY, size },
    {
      count: 30,
      colors: [shade(COLORS.dirt, -0.12), shade(COLORS.dirt, 0.06)],
      minRadius: 3,
      maxRadius: 9,
    },
  );
  ctx.fillStyle = COLORS.rock;
  ctx.fillRect(originX, rockTop, size, baseTop - rockTop);
  ctx.fillStyle = COLORS.deepDirt;
  ctx.fillRect(originX, baseTop, size, originY + size - baseTop);
}

function drawLipTile({
  ctx,
  random,
  originX,
  originY,
  size,
}: TileContext): void {
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(originX, originY, size, size);
  drawSpeckles(
    { ctx, random, originX, originY, size },
    {
      count: 14,
      colors: [shade(COLORS.grass, 0.08), shade(COLORS.grass, -0.1)],
      minRadius: 4,
      maxRadius: 12,
    },
  );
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
  const width = ATLAS_TILE_SIZE * ATLAS_COLUMNS;
  const height = ATLAS_TILE_SIZE * ATLAS_ROWS;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }
  const random = mulberry32(seed);
  const size = ATLAS_TILE_SIZE;
  const at = (slot: AtlasSlot): [number, number] => {
    const index = SLOT_INDEX[slot];
    return [
      (index % ATLAS_COLUMNS) * size,
      Math.floor(index / ATLAS_COLUMNS) * size,
    ];
  };
  const tileAt = (slot: AtlasSlot): TileContext => {
    const [originX, originY] = at(slot);
    return { ctx, random, originX, originY, size };
  };
  drawGrassTile(tileAt('grass'));
  drawDirtTile(tileAt('dirt'), false);
  drawDirtTile(tileAt('path_with_rocks'), true);
  drawSidewalkTile(tileAt('sidewalk'));
  drawRoadTile(tileAt('road'));
  drawWaterTile(tileAt('water'));
  drawSideTile(tileAt('side'));
  drawLipTile(tileAt('lip'));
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
