import { mulberry32 } from '@maw/utils/random';
import * as THREE from 'three';
import { FARM_PATH_PATCHES } from '../../game';
import { COLORS, createToonGradientMap } from '../core/materials';
import { GROUND_DEPTH, GROUND_WIDTH } from '../core/world';

/**
 * Procedural canvas texture for the farm ground.
 *
 * Grass fills the whole canvas and the dirt path network is painted on top as
 * one clipped union, using tiling patterns anchored in world space. Painting
 * paths into the background replaces the old per-strip ground meshes, which
 * overlapped at the same height (z-fighting) and restarted the dirt tiling at
 * every patch seam.
 *
 * Kept separate from the shared `Materials` palette so exported GLBs (which
 * convert palette materials to glTF PBR) never embed a canvas texture. Patterns
 * use a seeded PRNG so the farm looks identical on every load.
 */

const GRASS_TILE_WORLD = 3.4;
const PATH_TILE_WORLD = 2.4;
/**
 * Texture size cap: sharpest bake the GPU allows, mobile-safe below.
 *
 * The bake density is `cap / max(GROUND_WIDTH, GROUND_DEPTH)`. Widening the
 * ground plane from 46 to 76 units drops that from 32 to 26 px/unit at 2K, so a
 * 4K cap alone would ship a blurrier ground. 8192 restores the density on GPUs
 * that report it, while the `Math.min` in `getGroundTextureLayout` keeps weaker
 * hardware on its own limit.
 */
const MAX_GROUND_TEXTURE_SIZE = 8192;
const BASE_TILE_SIZE = 256;

export interface GroundTextureLayout {
  pixelsPerUnit: number;
  width: number;
  height: number;
  grassTileSize: number;
  pathTileSize: number;
}

/**
 * Chooses integer pixels-per-world-unit so the baked texture keeps square
 * pixels and fits within the GPU's texture size limit.
 */
export function getGroundTextureLayout(
  maxTextureSize: number,
): GroundTextureLayout {
  const maxDimension = Math.max(GROUND_WIDTH, GROUND_DEPTH);
  const pixelsPerUnit = Math.max(
    1,
    Math.floor(
      Math.min(maxTextureSize, MAX_GROUND_TEXTURE_SIZE) / maxDimension,
    ),
  );
  return {
    pixelsPerUnit,
    width: GROUND_WIDTH * pixelsPerUnit,
    height: GROUND_DEPTH * pixelsPerUnit,
    grassTileSize: Math.round(GRASS_TILE_WORLD * pixelsPerUnit),
    pathTileSize: Math.round(PATH_TILE_WORLD * pixelsPerUnit),
  };
}

function hasCanvas2d(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  // The Node GLB export shim provides a stub `document` without a view.
  if (typeof (document as Document).defaultView === 'undefined') {
    return false;
  }
  const canvas = document.createElement('canvas');
  return typeof canvas.getContext === 'function';
}

function shade(hex: string, amount: number): string {
  const color = new THREE.Color(hex);
  color.offsetHSL(0, 0, amount);
  return `#${color.getHexString()}`;
}

function drawGrassTexture(seed: number, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  const random = mulberry32(seed);
  const scale = size / BASE_TILE_SIZE;
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(0, 0, size, size);

  // Broad mottled patches break up the flat base colour.
  for (let index = 0; index < 42; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const radius = (12 + random() * 30) * scale;
    const tone =
      random() > 0.5 ? shade(COLORS.grass, 0.04) : shade(COLORS.grass, -0.05);
    ctx.fillStyle = tone;
    ctx.globalAlpha = 0.35 + random() * 0.25;
    ctx.beginPath();
    ctx.ellipse(
      x,
      y,
      radius,
      radius * (0.55 + random() * 0.5),
      random() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Short blade strokes at varied angles for a hand-painted grass look.
  for (let index = 0; index < 260; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const length = (3 + random() * 6) * scale;
    const lean = (random() - 0.5) * 4 * scale;
    const light = random() > 0.45;
    ctx.strokeStyle = light
      ? shade(COLORS.grass, 0.12)
      : shade(COLORS.grass, -0.12);
    ctx.globalAlpha = 0.35 + random() * 0.35;
    ctx.lineWidth = (1 + random() * 0.8) * scale;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + lean, y - length);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // A few tiny clover-like dots add scale variance.
  for (let index = 0; index < 60; index += 1) {
    ctx.fillStyle = shade(COLORS.grass, random() > 0.5 ? 0.16 : -0.15);
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.arc(
      random() * size,
      random() * size,
      (1 + random() * 1.6) * scale,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function drawDirtTexture(seed: number, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  const random = mulberry32(seed);
  const scale = size / BASE_TILE_SIZE;
  ctx.fillStyle = COLORS.path;
  ctx.fillRect(0, 0, size, size);

  // Earthy patches with varying opacity.
  for (let index = 0; index < 36; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const radius = (10 + random() * 34) * scale;
    ctx.fillStyle = shade(COLORS.path, random() > 0.5 ? -0.08 : 0.06);
    ctx.globalAlpha = 0.3 + random() * 0.3;
    ctx.beginPath();
    ctx.ellipse(
      x,
      y,
      radius,
      radius * (0.4 + random() * 0.6),
      random() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Faint packed-earth streaks suggest foot traffic and cart wheel wear.
  for (let index = 0; index < 22; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const width = (18 + random() * 44) * scale;
    ctx.strokeStyle = shade(COLORS.dirt, -0.06);
    ctx.globalAlpha = 0.18 + random() * 0.16;
    ctx.lineWidth = (1 + random() * 2.2) * scale;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + width * 0.5,
      y + (random() - 0.5) * 12 * scale,
      x + width,
      y + (random() - 0.5) * 6 * scale,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Pebbles with a light top and darker underside dot.
  for (let index = 0; index < 80; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const radius = (1.2 + random() * 2.8) * scale;
    ctx.fillStyle = shade(COLORS.dirt, -0.16);
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(x + 0.6 * scale, y + 0.8 * scale, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(COLORS.path, 0.1);
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Occasional dark flecks for grit.
  for (let index = 0; index < 90; index += 1) {
    ctx.fillStyle = shade(COLORS.dirt, -0.24);
    ctx.globalAlpha = 0.35;
    ctx.fillRect(random() * size, random() * size, 1.5 * scale, 1.5 * scale);
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function toGroundPixel(
  layout: GroundTextureLayout,
  x: number,
  z: number,
): [number, number] {
  return [
    (x + GROUND_WIDTH / 2) * layout.pixelsPerUnit,
    (z + GROUND_DEPTH / 2) * layout.pixelsPerUnit,
  ];
}

/**
 * Clips to the union of every dirt patch and fills it once with the
 * world-anchored dirt pattern. Adjacent and overlapping strips therefore share
 * a continuous pattern with no seams or stacked layers.
 */
function fillDirtPaths(
  ctx: CanvasRenderingContext2D,
  pattern: CanvasPattern,
  layout: GroundTextureLayout,
): void {
  ctx.save();
  ctx.beginPath();
  for (const patch of FARM_PATH_PATCHES) {
    const [left, top] = toGroundPixel(
      layout,
      patch.x - patch.width / 2,
      patch.z - patch.depth / 2,
    );
    ctx.rect(
      left,
      top,
      patch.width * layout.pixelsPerUnit,
      patch.depth * layout.pixelsPerUnit,
    );
  }
  ctx.clip();
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, layout.width, layout.height);
  ctx.restore();
}

function drawGroundTexture(
  seed: number,
  layout: GroundTextureLayout,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = layout.width;
  canvas.height = layout.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  const grassPattern = ctx.createPattern(
    drawGrassTexture(seed, layout.grassTileSize),
    'repeat',
  );
  if (!grassPattern) {
    return canvas;
  }
  ctx.fillStyle = grassPattern;
  ctx.fillRect(0, 0, layout.width, layout.height);

  const dirtPattern = ctx.createPattern(
    drawDirtTexture(seed ^ 0x7f4a7c15, layout.pathTileSize),
    'repeat',
  );
  if (dirtPattern) {
    fillDirtPaths(ctx, dirtPattern, layout);
  }
  return canvas;
}

function makeGroundTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = 'ground';
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Builds the single baked grass + dirt path material. `maxTextureSize` should
 * be the renderer's capability so high-DPI GPUs get the sharper 4K bake while
 * 2K-only hardware stays within its limit. Falls back to a flat toon material
 * when 2D canvas drawing is unavailable (Node tests or the export shim).
 */
export function createGroundMaterial(
  maxTextureSize = 2048,
): THREE.MeshToonMaterial {
  const gradientMap = createToonGradientMap();
  if (!hasCanvas2d()) {
    const fallback = new THREE.MeshToonMaterial({
      color: COLORS.grass,
      gradientMap,
    });
    fallback.name = 'ground';
    fallback.userData.eggTowerOwned = true;
    return fallback;
  }
  const layout = getGroundTextureLayout(maxTextureSize);
  const material = new THREE.MeshToonMaterial({
    color: '#ffffff',
    map: makeGroundTexture(drawGroundTexture(0x62b1c1d5, layout)),
    gradientMap,
  });
  material.name = 'ground';
  material.userData.eggTowerOwned = true;
  return material;
}
