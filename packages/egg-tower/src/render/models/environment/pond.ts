import { FARM_LAYOUT } from '#/game/layout/positions';
import { addMesh } from '#/render/core/mesh';
import type { FarmWorld } from '#/render/core/world';

export function addPond(world: FarmWorld) {
  // The pond surface is already painted as `water` cells in the merged terrain
  // mesh; this adds the bank rim, reeds and lily pads only.
  const { gl, scene, geometries, materials } = world;
  const { pond } = FARM_LAYOUT;
  const inset = 0.16;
  const halfX = pond.width / 2 + inset;
  const halfZ = pond.depth / 2 + inset;
  // Four low rim boxes frame the pond basin just above the water cells.
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.waterEdge,
    position: [pond.x, 0.01, pond.z - halfZ],
    scale: [pond.width + inset * 2, 0.06, 0.14],
  });
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.waterEdge,
    position: [pond.x, 0.01, pond.z + halfZ],
    scale: [pond.width + inset * 2, 0.06, 0.14],
  });
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.waterEdge,
    position: [pond.x - halfX, 0.01, pond.z],
    scale: [0.14, 0.06, pond.depth + inset * 2],
  });
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.waterEdge,
    position: [pond.x + halfX, 0.01, pond.z],
    scale: [0.14, 0.06, pond.depth + inset * 2],
  });
  addReeds(world);
  addLilyPads(world);
}

function addReeds(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const { pond } = FARM_LAYOUT;
  // Reeds cluster along the bank, mostly around the western and northern rim.
  const reeds: Array<[number, number, number]> = [
    [pond.x - pond.width / 2 - 0.1, pond.z - pond.depth / 2 + 0.3, 0.95],
    [pond.x - pond.width / 2 - 0.16, pond.z - pond.depth / 2 + 1.0, 1.2],
    [pond.x - pond.width / 2 - 0.06, pond.z + pond.depth / 2 - 0.5, 0.85],
    [pond.x - 1.4, pond.z - pond.depth / 2 - 0.12, 1.1],
    [pond.x - 0.5, pond.z - pond.depth / 2 - 0.18, 0.8],
    [pond.x + 0.6, pond.z - pond.depth / 2 - 0.1, 1.0],
    [pond.x + pond.width / 2 + 0.05, pond.z + 0.2, 0.9],
    [pond.x + 0.9, pond.z + pond.depth / 2 + 0.08, 0.75],
    [pond.x - 0.8, pond.z + pond.depth / 2 + 0.06, 0.7],
  ];
  for (const [x, z, height] of reeds) {
    addMesh(gl, {
      parent: scene,
      geometry: geometries.cylinder,
      program: materials.reedStalk,
      position: [x, 0.45 * height, z],
      scale: [0.06, 0.9 * height, 0.06],
    });
    addMesh(gl, {
      parent: scene,
      geometry: geometries.cylinder,
      program: materials.reedHead,
      position: [x, 0.95 * height, z],
      scale: [0.1, 0.28, 0.1],
    });
    // A leaf blade leaning away from the stalk.
    addMesh(gl, {
      parent: scene,
      geometry: geometries.box,
      program: materials.cornLeaf,
      position: [x + 0.11, 0.38 * height, z + 0.04],
      scale: [0.04, 0.55 * height, 0.14],
      rotationY: 0.5,
    });
  }
}

function addLilyPads(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const { pond } = FARM_LAYOUT;
  const pads: Array<[number, number, number]> = [
    [pond.x + 0.9, pond.z + 0.35, 0.36],
    [pond.x + 0.35, pond.z - 0.55, 0.28],
    [pond.x + 1.45, pond.z - 0.45, 0.24],
    [pond.x - 0.9, pond.z + 0.55, 0.26],
    [pond.x + 0.1, pond.z + 0.7, 0.22],
  ];
  for (const [x, z, size] of pads) {
    const pad = addMesh(gl, {
      parent: scene,
      geometry: geometries.cylinder,
      program: materials.lilyPad,
      position: [x, 0.075, z],
      scale: [size, 0.03, size],
    });
    pad.rotation.y = x * 2.1;
  }
}

/**
 * Two swinging wooden leaves at the gate opening, each pivoting on its outer
 * hinge post. Closed at rest; `setGateOpen` rotates them inward/outward.
 */
