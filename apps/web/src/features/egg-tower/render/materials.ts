import { Color, type OGLRenderingContext, Program } from 'ogl';
import type { DayNightLighting } from './day-night';
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shaders';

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
  skyscraperConcrete: '#aeb6bd',
  skyscraperGlass: '#6fa7c7',
  skyscraperGlassLit: '#f4d98b',
  skyscraperDark: '#5a646d',
  skyscraperRoof: '#7b858e',
  skyscraperAntenna: '#d64545',
  skyscraperFrame: '#e2e8ed',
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

export type Materials = Record<ColorKey, Program> & {
  customerShirts: Program[];
};

function makeProgram(gl: OGLRenderingContext, color: string): Program {
  return new Program(gl, {
    vertex: VERTEX_SHADER,
    fragment: FRAGMENT_SHADER,
    uniforms: {
      uColor: { value: new Color(color) },
      uLightDirection: { value: [0.45, 1, 0.55] },
      uSunColor: { value: [1, 0.98, 0.92] },
      uAmbient: { value: 0.55 },
    },
  });
}

/** Applies the shared day-night lighting uniform values to every material. */
export function applyLighting(
  materials: Materials,
  lighting: DayNightLighting,
): void {
  for (const key of Object.keys(COLORS) as ColorKey[]) {
    const program = materials[key];
    program.uniforms.uLightDirection.value = lighting.lightDirection;
    program.uniforms.uSunColor.value = lighting.sunColor;
    program.uniforms.uAmbient.value = lighting.ambient;
  }
}

export function createMaterials(gl: OGLRenderingContext): Materials {
  const materials = {} as Record<ColorKey, Program>;
  for (const key of Object.keys(COLORS) as ColorKey[]) {
    materials[key] = makeProgram(gl, COLORS[key]);
  }
  const missing = Object.entries(materials).filter(([, program]) => !program);
  if (missing.length > 0) {
    throw new Error(`Missing materials: ${missing.map(([k]) => k).join(', ')}`);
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
