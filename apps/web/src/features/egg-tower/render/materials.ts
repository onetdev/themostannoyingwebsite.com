import { Color, type OGLRenderingContext, Program } from 'ogl';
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
  worker: '#3f74c7',
  workerHead: '#f0c9a0',
  basket: '#a46a35',
  barn: '#a04a37',
  barnRoof: '#4f3a33',
  barnTrim: '#efe2c4',
  kitchen: '#d8d4c8',
  kitchenRoof: '#475569',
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
  guestHouse: '#d9c8a8',
  guestRoof: '#8a4b3c',
  markedPath: '#e3c689',
  stationPad: '#c9a45c',
  stationPadBorder: '#8d6b36',
  workerCap: '#f0b93a',
  employeeA: '#2f8f6b',
  employeeB: '#b8557a',
  employeeC: '#8a63c9',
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
    },
  });
}

export function createMaterials(gl: OGLRenderingContext): Materials {
  const materials = {} as Record<ColorKey, Program>;
  for (const key of Object.keys(COLORS) as ColorKey[]) {
    materials[key] = makeProgram(gl, COLORS[key]);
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
