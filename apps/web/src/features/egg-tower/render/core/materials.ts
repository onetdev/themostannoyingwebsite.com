import * as THREE from 'three';
import type { DayNightLighting } from './day-night';

export const COLORS = {
  grass: '#79a64b',
  path: '#d8b776',
  dirt: '#b9925c',
  water: '#58a7c8',
  waterEdge: '#3f86a8',
  // Floating dirt island bands, bottom to top: deep base, rock seam, dirt wall,
  // turf lip. `islandDirt` is deliberately browner than `dirt` so the side wall
  // reads as its own layer against the grass above it.
  islandDirtDeep: '#6b4f34',
  islandRock: '#8a7c68',
  islandDirt: '#9c7448',
  islandGrassLip: '#79a64b',
  reedStalk: '#6f8f3c',
  reedHead: '#7b5236',
  lilyPad: '#4d8b3f',
  fence: '#efd09a',
  fenceDark: '#a77e4e',
  treeTrunk: '#7b5337',
  treeCrown: '#376d3b',
  treeCrownLight: '#4e8d43',
  corn: '#e0b33b',
  cornbread: '#c98a3f',
  cornmeal: '#e8d39a',
  milk: '#f4f6f8',
  butter: '#f7e08a',
  cornLeaf: '#6a9a3a',
  chicken: '#f5efe2',
  chickenBeak: '#e9a13b',
  chickenComb: '#cf3f36',
  egg: '#f7e8cf',
  cookedEgg: '#d9873b',
  rottenEgg: '#7f8f4a',
  explosionCore: '#ffcf5a',
  explosionOuter: '#e8552f',
  worker: '#3f74c7',
  barnDark: '#8a2a21',
  barnRoof: '#8a929b',
  barnRoofDark: '#6f7780',
  barnTrim: '#f1e8d6',
  barnWindow: '#3b2a24',
  silo: '#c8ced4',
  siloBand: '#7f868d',
  hay: '#e3c15b',
  smoke: '#e8ecef',
  woodDark: '#6f4a2c',
  kitchenFire: '#f58b2f',
  barBack: '#2f3b2f',
  barFull: '#e23a3a',
  star: '#ffd23f',
  angry: '#e0453a',
  zzz: '#dbe7f5',
  gate: '#8b6a45',
  cornSoil: '#7c6237',
  road: '#7c8084',
  sidewalk: '#d9d3c4',
  sidewalkJoint: '#b9b2a2',
  roadLine: '#f1e4b5',
  curb: '#cfc8ba',
  // Debug-overlay accents (the tower shell itself is authored in the GLBs).
  dataCenterGlass: '#1f6f8c',
  dataCenterGlassLit: '#f4b84a',
  dataCenterDark: '#11151c',
  strawHatBand: '#a8642e',
  weasel: '#8d5a36',
  weaselTail: '#c9a26b',
  weaselPaw: '#5d3d26',
  bakeryWall: '#c9b79c',
  coopPlank: '#c9a26b',
  coopPlankDark: '#8f6a3f',
  coopRoofWood: '#7d5a3b',
  meshWire: '#d9cdb5',
  carRed: '#c9483f',
  carBlue: '#3f6fb5',
  carYellow: '#e0b33b',
  carGreen: '#4d8b5a',
  carWhite: '#e8e4da',
  carDark: '#3b4046',
  carGlass: '#8fc3dc',
  tire: '#2a2c30',
  headlight: '#f9e79a',
  taillight: '#d9483b',
  roadArrow: '#dfe4e0',
  duck: '#f4f0e6',
  duckHead: '#2f7d4f',
  fish: '#e08a3c',
  fishFin: '#c46b2a',
  splash: '#eaf7fb',
} as const;

export type ColorKey = keyof typeof COLORS;

export type ToonMaterial = THREE.MeshToonMaterial;

export type Materials = Record<ColorKey, ToonMaterial> & {
  /** Atlas-textured merged terrain material (assigned by the environment). */
  terrain?: ToonMaterial;
};

export interface SharedLighting {
  directional: THREE.DirectionalLight;
  hemisphere: THREE.HemisphereLight;
  ambient: THREE.AmbientLight;
  fog: THREE.Fog;
}

/**
 * Three-step banded gradient used by every toon material so lighting reads as
 * crisp low-poly bands instead of smooth shading.
 */
export function createToonGradientMap(): THREE.DataTexture {
  const data = new Uint8Array([110, 180, 255]);
  const texture = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

const gradientMap = createToonGradientMap();

function createToonMaterial(color: string, name?: string): ToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap,
    name,
  });
}

export function createMaterials(): Materials {
  const materials = {} as Record<ColorKey, ToonMaterial>;
  for (const key of Object.keys(COLORS) as ColorKey[]) {
    materials[key] = createToonMaterial(COLORS[key], key);
  }
  return materials;
}

/**
 * Applies the shared day-night curve to the scene lights and fog instead of
 * mutating a uniform per material.
 */
export function applyLighting(
  lighting: SharedLighting,
  dayNight: DayNightLighting,
): void {
  const { sunColor, fog, fillColor } = dayNight;
  const [sx, sy, sz] = sunColor;
  lighting.directional.color.setRGB(sx, sy, sz);
  // Warm sun during the day; fades to zero through dusk/dawn. `castShadow`
  // stays permanently enabled on the light and only the shadow intensity
  // fades so nothing recompiles or pops.
  lighting.directional.intensity = 2.4 * dayNight.sunIntensity;
  lighting.directional.shadow.intensity = dayNight.shadowIntensity;
  lighting.hemisphere.color.setRGB(fillColor[0], fillColor[1], fillColor[2]);
  lighting.hemisphere.groundColor.setRGB(
    0.32 * fillColor[0],
    0.4 * fillColor[1],
    0.28 * fillColor[2],
  );
  lighting.hemisphere.intensity =
    (0.55 + dayNight.ambient * 0.6) * dayNight.fillIntensity;
  lighting.ambient.color.setRGB(
    fillColor[0] * 0.9,
    fillColor[1] * 0.92,
    fillColor[2] * 0.95,
  );
  lighting.ambient.intensity = 0.22 + dayNight.ambient * 0.35;
  lighting.fog.color.setRGB(fog[0], fog[1], fog[2]);
}

export function applySceneLighting(
  scene: THREE.Scene,
  lighting: SharedLighting,
  dayNight: DayNightLighting,
): void {
  applyLighting(lighting, dayNight);
  scene.background = new THREE.Color(
    dayNight.skyTop[0],
    dayNight.skyTop[1],
    dayNight.skyTop[2],
  );
  scene.fog = lighting.fog;
}
