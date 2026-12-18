import { createPerimeterFence } from './fence';
import { addMesh } from './mesh';
import { type FarmWorld, GROUND_DEPTH, GROUND_WIDTH } from './world';

interface PatchSpec {
  x: number;
  z: number;
  width: number;
  depth: number;
  rotation?: number;
}

function addGroundPatch(
  world: FarmWorld,
  { x, z, width, depth, rotation = 0 }: PatchSpec,
) {
  const { gl, scene, geometries, materials } = world;
  const mesh = addMesh(gl, {
    parent: scene,
    geometry: geometries.ground,
    program: materials.path,
    position: [x, 0.002, z],
    scale: [width / GROUND_WIDTH, depth / GROUND_DEPTH, 1],
    rotationY: rotation,
  });
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

function addTrees(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const trees: Array<[number, number, number]> = [
    [-10.2, -6.4, 1.2],
    [-8.7, 7.7, 1.5],
    [8.7, 7.8, 1.3],
    [10.4, 0.5, 1.4],
    [9.4, -6.7, 1.6],
    [-5.4, -6.9, 1.1],
    [4.6, -7, 1.2],
    [-10.3, 2.4, 1.05],
  ];
  for (const [x, z, scale] of trees) {
    addMesh(gl, {
      parent: scene,
      geometry: geometries.cylinder,
      program: materials.treeTrunk,
      position: [x, 0.55 * scale, z],
      scale: [0.3 * scale, 1.1 * scale, 0.3 * scale],
    });
    addMesh(gl, {
      parent: scene,
      geometry: geometries.sphere,
      program: materials.treeCrown,
      position: [x, 1.55 * scale, z],
      scale: [1.5 * scale, 1.6 * scale, 1.5 * scale],
    });
    addMesh(gl, {
      parent: scene,
      geometry: geometries.sphere,
      program: materials.treeCrownLight,
      position: [x + 0.3 * scale, 1.95 * scale, z - 0.2 * scale],
      scale: [scale, 1.1 * scale, scale],
    });
  }
}

export function createStaticEnvironment(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;

  const groundMesh = addMesh(gl, {
    parent: scene,
    geometry: geometries.ground,
    program: materials.grass,
    position: [0, -0.01, 0],
    scale: [1, 1, 1],
  });
  groundMesh.rotation.x = -Math.PI / 2;

  const pond = addMesh(gl, {
    parent: scene,
    geometry: geometries.sphere,
    program: materials.water,
    position: [-3.5, 0, 5],
    scale: [4.2, 0.12, 2.4],
    rotationY: 0.4,
  });
  pond.rotation.x = Math.PI / 2;

  for (const spec of [
    { x: 0, z: 4.2, width: 24, depth: 1.1, rotation: 0 },
    { x: -3.4, z: 0, width: 10, depth: 1, rotation: -0.09 },
    { x: 2.7, z: 0, width: 0.8, depth: 11, rotation: 0 },
  ]) {
    addGroundPatch(world, spec);
  }

  const patchMaterial = materials.grassDark;
  const patches: Array<[number, number, number, number]> = [
    [-5.2, 2.8, 4.2, 2.2],
    [5.6, -2.2, 3.4, 2.6],
    [-1.4, -3.4, 3, 1.8],
  ];
  for (const [x, z, width, depth] of patches) {
    const patch = addMesh(gl, {
      parent: scene,
      geometry: geometries.ground,
      program: patchMaterial,
      position: [x, 0.003, z],
      scale: [width / GROUND_WIDTH, depth / GROUND_DEPTH, 1],
    });
    patch.rotation.x = -Math.PI / 2;
  }

  createPerimeterFence(world);
  addTrees(world);
}
