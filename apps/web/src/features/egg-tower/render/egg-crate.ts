import { Transform } from 'ogl';
import { addMesh } from './mesh';
import type { FarmWorld } from './world';

const CRATE_HALF = 0.34;
const CRATE_WALL = 0.05;
const CRATE_HEIGHT = 0.26;
const CRATE_FLOOR_Y = 0.03;

/** Builds an open wooden crate sized to hold a 2x2 egg base layer. */
export function createEggCrate(
  world: FarmWorld,
  parent: Transform,
  position: [number, number, number],
): Transform {
  const { gl, geometries, materials } = world;
  const crate = new Transform();
  crate.position.set(...position);
  crate.setParent(parent);

  addMesh(gl, {
    parent: crate,
    geometry: geometries.box,
    program: materials.crateDark,
    position: [0, CRATE_FLOOR_Y, 0],
    scale: [CRATE_HALF * 2, 0.06, CRATE_HALF * 2],
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: crate,
      geometry: geometries.box,
      program: materials.crate,
      position: [side * (CRATE_HALF - CRATE_WALL / 2), 0.19, 0],
      scale: [CRATE_WALL, CRATE_HEIGHT, CRATE_HALF * 2],
    });
    addMesh(gl, {
      parent: crate,
      geometry: geometries.box,
      program: materials.crate,
      position: [0, 0.19, side * (CRATE_HALF - CRATE_WALL / 2)],
      scale: [CRATE_HALF * 2, CRATE_HEIGHT, CRATE_WALL],
    });
  }
  return crate;
}
