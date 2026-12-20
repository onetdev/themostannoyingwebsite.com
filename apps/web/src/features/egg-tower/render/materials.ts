import * as THREE from 'three';
import type { DayNightLighting } from './day-night';

export const COLORS = {
  grass: '#79a64b',
  grassDark: '#558236',
  path: '#d8b776',
  dirt: '#b9925c',
  water: '#58a7c8',
  waterEdge: '#3f86a8',
  reedStalk: '#6f8f3c',
  reedHead: '#7b5236',
  lilyPad: '#4d8b3f',
  coopWall: '#e6bf83',
  coopRoof: '#b4543b',
  coopLocked: '#5f6f62',
  coopLockedRoof: '#7c4a3f',
  fence: '#efd09a',
  fenceDark: '#a77e4e',
  treeTrunk: '#7b5337',
  treeCrown: '#376d3b',
  treeCrownLight: '#4e8d43',
  corn: '#e0b33b',
  cornbread: '#c98a3f',
  cornmeal: '#e8d39a',
  milk: '#f4f6f8',
  cheese: '#f2c64e',
  butter: '#f7e08a',
  siloMetal: '#c8ced4',
  cornLeaf: '#6a9a3a',
  chicken: '#f5efe2',
  chickenBeak: '#e9a13b',
  chickenComb: '#cf3f36',
  egg: '#f7e8cf',
  cookedEgg: '#d9873b',
  rottenEgg: '#7f8f4a',
  trashBin: '#5a6b5f',
  trashBinDark: '#3f4d44',
  trashBinRim: '#8a9a8d',
  explosionCore: '#ffcf5a',
  explosionOuter: '#e8552f',
  worker: '#3f74c7',
  workerHead: '#f0c9a0',
  barn: '#b23a2e',
  barnDark: '#8a2a21',
  barnRoof: '#8a929b',
  barnRoofDark: '#6f7780',
  barnTrim: '#f1e8d6',
  barnWindow: '#3b2a24',
  kitchen: '#d8d4c8',
  kitchenRoof: '#475569',
  silo: '#c8ced4',
  siloBand: '#7f868d',
  hay: '#e3c15b',
  hayDark: '#c9a53f',
  barrel: '#8b5a3c',
  smoke: '#e8ecef',
  queueAwningA: '#4f8a5b',
  queueAwningB: '#f3ead2',
  woodDark: '#6f4a2c',
  kitchenFire: '#f58b2f',
  marketCounter: '#8b5a3c',
  marketAwningA: '#d64b4b',
  marketAwningB: '#f3ead2',
  customerSkin: '#f0c9a0',
  customerHair: '#49362b',
  customerShirt0: '#5f7ecb',
  customerShirt1: '#c96d8d',
  customerShirt2: '#3f74c7',
  customerShirt3: '#cf3f36',
  barBack: '#2f3b2f',
  barFull: '#e23a3a',
  star: '#ffd23f',
  angry: '#e0453a',
  zzz: '#dbe7f5',
  gate: '#8b6a45',
  cornField: '#a98f4f',
  cornSoil: '#7c6237',
  road: '#7c8084',
  sidewalk: '#d9d3c4',
  sidewalkJoint: '#b9b2a2',
  roadLine: '#f1e4b5',
  curb: '#cfc8ba',
  guestHouse: '#d9c8a8',
  guestRoof: '#8a4b3c',
  markedPath: '#e3c689',
  // Data-center shell is dark charcoal (not pitch black) so the glowing rack
  // LEDs and red beacon pop with contrast day and night.
  skyscraperConcrete: '#2b323d',
  skyscraperGlass: '#1f6f8c',
  skyscraperGlassLit: '#f4b84a',
  skyscraperDark: '#11151c',
  skyscraperRoof: '#232a33',
  skyscraperAntenna: '#d64545',
  skyscraperFrame: '#3a4452',
  workerCap: '#f0b93a',
  workerHair: '#5a3d28',
  workerShirt: '#4f86d6',
  workerOveralls: '#2f5f9e',
  workerSkinDark: '#d9a978',
  workerShoe: '#4a3424',
  strawHat: '#e9c46a',
  strawHatBand: '#a8642e',
  employeeA: '#2f8f6b',
  employeeB: '#b8557a',
  employeeC: '#8a63c9',
  employeeD: '#b98a2f',
  employeeShoe: '#3f2d20',
  apron: '#efe6cf',
  weasel: '#8d5a36',
  weaselTail: '#c9a26b',
  weaselPaw: '#5d3d26',
  crate: '#b07a42',
  crateDark: '#8a5a2b',
  bakeryWall: '#c9b79c',
  coopPlank: '#c9a26b',
  coopPlankDark: '#8f6a3f',
  coopRoofWood: '#7d5a3b',
  coopRoofDark: '#5d4129',
  coopStilt: '#6d4c2f',
  meshWire: '#d9cdb5',
  chalkboard: '#36453d',
  chalk: '#f2ead8',
  awningCream: '#f3e3b8',
  awningTan: '#c9a26b',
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
} as const;

export type ColorKey = keyof typeof COLORS;

export type ToonMaterial = THREE.MeshToonMaterial;

export type Materials = Record<ColorKey, ToonMaterial> & {
  customerShirts: ToonMaterial[];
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
  return {
    ...materials,
    customerShirts: [
      materials.customerShirt0,
      materials.customerShirt1,
      materials.customerShirt2,
      materials.customerShirt3,
    ],
  };
}

/**
 * Applies the shared day-night curve to the scene lights and fog instead of
 * mutating a uniform per material.
 */
export function applyLighting(
  lighting: SharedLighting,
  dayNight: DayNightLighting,
): void {
  const { lightDirection, sunColor, ambient, sky, fog } = dayNight;
  const [sx, sy, sz] = sunColor;
  const [lx, ly, lz] = lightDirection;
  // Night shifts the fill light toward a cool blue so shadows, the ground and
  // the sky all read as moonlit rather than just dimmed.
  const night = Math.min(1, Math.max(0, (0.58 - ambient) / 0.28));
  const cool = 1 - night * 0.55;
  lighting.directional.color.setRGB(sx, sy, sz);
  lighting.directional.position.set(lx * 14, Math.max(4, ly * 16), lz * 14);
  lighting.directional.intensity = 1.25 * (0.35 + ambient);
  lighting.hemisphere.color.setRGB(sx * 0.95 * cool, sy * 0.97, sz);
  lighting.hemisphere.groundColor.setRGB(
    0.32 * cool,
    0.4 * (1 - night * 0.35),
    0.28 + night * 0.22,
  );
  lighting.hemisphere.intensity = 0.55 + ambient * 0.6;
  lighting.ambient.color.setRGB(sx * 0.8, sy * 0.9, sz);
  lighting.ambient.intensity = 0.22 + ambient * 0.35;
  lighting.fog.color.setRGB(fog[0], fog[1], fog[2]);
  void sky;
}

export function applySceneLighting(
  scene: THREE.Scene,
  lighting: SharedLighting,
  dayNight: DayNightLighting,
): void {
  applyLighting(lighting, dayNight);
  scene.background = new THREE.Color(
    dayNight.sky[0],
    dayNight.sky[1],
    dayNight.sky[2],
  );
  scene.fog = lighting.fog;
}
