import * as THREE from 'three';
import { COLORS, createToonGradientMap } from '../core/materials';

/**
 * Procedural canvas textures for the farm ground and dirt paths.
 *
 * Kept separate from the shared `Materials` palette so exported GLBs (which
 * convert palette materials to glTF PBR) never embed a canvas texture. The
 * grass tiles a large mottled pattern with blade speckles; dirt paths tile
 * earth patches, pebbles and wheel-worn streaks. Patterns use a seeded PRNG
 * so the farm looks identical on every load.
 */

const GRASS_TILE_WORLD = 3.4;
const PATH_TILE_WORLD = 2.4;

export interface GroundMaterials {
  grass: THREE.MeshToonMaterial;
  path: THREE.MeshToonMaterial;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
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

function drawGrassTexture(seed: number): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  const random = mulberry32(seed);
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(0, 0, size, size);

  // Broad mottled patches break up the flat base colour.
  for (let index = 0; index < 42; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const radius = 12 + random() * 30;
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
    const length = 3 + random() * 6;
    const lean = (random() - 0.5) * 4;
    const light = random() > 0.45;
    ctx.strokeStyle = light
      ? shade(COLORS.grass, 0.12)
      : shade(COLORS.grass, -0.12);
    ctx.globalAlpha = 0.35 + random() * 0.35;
    ctx.lineWidth = 1 + random() * 0.8;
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
      1 + random() * 1.6,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function drawDirtTexture(seed: number): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  const random = mulberry32(seed);
  ctx.fillStyle = COLORS.path;
  ctx.fillRect(0, 0, size, size);

  // Earthy patches with varying opacity.
  for (let index = 0; index < 36; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const radius = 10 + random() * 34;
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
    const width = 18 + random() * 44;
    ctx.strokeStyle = shade(COLORS.dirt, -0.06);
    ctx.globalAlpha = 0.18 + random() * 0.16;
    ctx.lineWidth = 1 + random() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + width * 0.5,
      y + (random() - 0.5) * 12,
      x + width,
      y + (random() - 0.5) * 6,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Pebbles with a light top and darker underside dot.
  for (let index = 0; index < 80; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const radius = 1.2 + random() * 2.8;
    ctx.fillStyle = shade(COLORS.dirt, -0.16);
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(x + 0.6, y + 0.8, radius, 0, Math.PI * 2);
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
    ctx.fillRect(random() * size, random() * size, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function makeTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Builds the grass and dirt materials with procedural canvases. Falls back to
 * plain flat toon materials when 2D canvas drawing is unavailable (Node tests
 * or the export shim).
 */
export function createGroundMaterials(): GroundMaterials {
  const gradientMap = createToonGradientMap();
  const make = (color: string): THREE.MeshToonMaterial => {
    const material = new THREE.MeshToonMaterial({ color, gradientMap });
    material.userData.eggTowerOwned = true;
    return material;
  };
  if (!hasCanvas2d()) {
    return {
      grass: make(COLORS.grass),
      path: make(COLORS.path),
    };
  }
  const grassCanvas = drawGrassTexture(0x9e3779b1);
  const pathCanvas = drawDirtTexture(0x51f15e);
  const grassTexture = makeTexture(grassCanvas);
  grassTexture.repeat.set(56 / GRASS_TILE_WORLD, 54 / GRASS_TILE_WORLD);
  const grass = new THREE.MeshToonMaterial({
    color: '#ffffff',
    map: grassTexture,
    gradientMap,
  });
  grass.name = 'groundGrass';
  grass.userData.eggTowerOwned = true;
  const path = new THREE.MeshToonMaterial({
    color: '#ffffff',
    map: makeTexture(pathCanvas),
    gradientMap,
  });
  path.name = 'groundPath';
  path.userData.eggTowerOwned = true;
  return { grass, path };
}

/**
 * Clones the path material with a canvas texture whose tiling matches the
 * patch's world dimensions so dirt texture density stays constant on every
 * path width.
 */
export function getPathPatchMaterial(
  base: GroundMaterials,
  width: number,
  depth: number,
): THREE.MeshToonMaterial {
  const map = base.path.map;
  if (!map) {
    return base.path;
  }
  const clonedMap = map.clone();
  clonedMap.needsUpdate = true;
  clonedMap.repeat.set(
    Math.max(1, width / PATH_TILE_WORLD),
    Math.max(1, depth / PATH_TILE_WORLD),
  );
  const material = base.path.clone();
  material.map = clonedMap;
  material.userData.eggTowerOwned = true;
  return material;
}
