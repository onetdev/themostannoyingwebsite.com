import { FARM_LAYOUT } from '../game';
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

function addDirtPaths(world: FarmWorld) {
  const paths: PatchSpec[] = [
    // Market approach along the front fence.
    { x: 0, z: 5.85, width: 32, depth: 0.95 },
    // Main north-south walkway from the gate.
    { x: 0.6, z: 0.2, width: 0.85, depth: 13 },
    // Branch to the barn kitchen window.
    { x: -5.0, z: -2.6, width: 5.4, depth: 0.8 },
    // Branches to the east coop plots.
    { x: 6.1, z: -0.4, width: 0.8, depth: 11 },
    { x: 5.6, z: 1.5, width: 0.8, depth: 0.75 },
    { x: 5.6, z: 3.75, width: 0.8, depth: 0.75 },
    { x: 5.6, z: -4.75, width: 0.8, depth: 0.75 },
    // Short spur through the gate opening to the customer lane.
    { x: 3.6, z: 6.45, width: 1.4, depth: 1.4 },
  ];
  for (const spec of paths) {
    addGroundPatch(world, spec);
  }
}

function addCornfield(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const { cornfield } = FARM_LAYOUT;
  const minX = -16;
  const maxX = 16;
  const centerZ = (cornfield.minZ + cornfield.maxZ) / 2;
  const depth = cornfield.maxZ - cornfield.minZ;

  addMesh(gl, {
    parent: scene,
    geometry: geometries.ground,
    program: materials.cornSoil,
    position: [0, 0.001, centerZ],
    scale: [(maxX - minX) / GROUND_WIDTH, depth / GROUND_DEPTH, 1],
    rotationY: 0,
  }).rotation.x = -Math.PI / 2;

  // Rows of low-poly corn stalks at the northern natural boundary. The field
  // spans the full width and depth so it always fills the top of the screen.
  const rowCount = 12;
  const stalkCount = 52;
  for (let row = 0; row < rowCount; row += 1) {
    const z = cornfield.minZ + 0.6 + (row * (depth - 1.2)) / (rowCount - 1);
    for (let index = 0; index < stalkCount; index += 1) {
      const x = minX + 0.3 + (index * (maxX - minX - 0.6)) / (stalkCount - 1);
      addMesh(gl, {
        parent: scene,
        geometry: geometries.box,
        program: materials.cornLeaf,
        position: [x, 0.55, z],
        scale: [0.16, 1.1, 0.16],
      });
      addMesh(gl, {
        parent: scene,
        geometry: geometries.box,
        program: materials.corn,
        position: [x, 1.05, z],
        scale: [0.24, 0.28, 0.24],
        rotationY: 0.4,
      });
    }
  }
}

function addForestBoundary(world: FarmWorld, side: 'east' | 'west') {
  const { gl, scene, geometries, materials } = world;
  // Multi-row forest belts sit well outside the fence and extend past the
  // viewport, so the screen stays filled when the worker stands at an edge.
  const baseX = side === 'west' ? -13.4 : 13.4;
  const direction = side === 'west' ? -1 : 1;
  const rows = 4;
  const zPositions = [-8.8, -6.2, -3.6, -1.0, 1.6, 4.2, 6.8, 9.2];
  for (let row = 0; row < rows; row += 1) {
    const x = baseX + direction * row * 2.1;
    zPositions.forEach((z, index) => {
      const scale = 1.15 + ((index + row) % 3) * 0.25;
      const jitterX = (index + row) % 2 === 0 ? 0 : direction * 0.7;
      const jitterZ = (index % 2 === 0 ? 0 : 0.6) + row * 0.25;
      addMesh(gl, {
        parent: scene,
        geometry: geometries.cylinder,
        program: materials.treeTrunk,
        position: [x + jitterX, 0.55 * scale, z + jitterZ],
        scale: [0.3 * scale, 1.1 * scale, 0.3 * scale],
      });
      addMesh(gl, {
        parent: scene,
        geometry: geometries.sphere,
        program: materials.treeCrown,
        position: [x + jitterX, 1.55 * scale, z + jitterZ],
        scale: [1.5 * scale, 1.6 * scale, 1.5 * scale],
      });
      addMesh(gl, {
        parent: scene,
        geometry: geometries.sphere,
        program: materials.treeCrownLight,
        position: [
          x + jitterX + 0.3 * scale,
          1.95 * scale,
          z + jitterZ - 0.2 * scale,
        ],
        scale: [scale, 1.1 * scale, scale],
      });
    });
  }
}

function addPond(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const { pond } = FARM_LAYOUT;
  // The sphere is rotated a quarter turn around X so its local Y axis becomes
  // world Z. Scale is applied in the sphere's local space, so the depth goes
  // on local Y and the thin vertical axis on local Z; otherwise the pond
  // stands up on edge like a fin.
  const rim = addMesh(gl, {
    parent: scene,
    geometry: geometries.sphere,
    program: materials.waterEdge,
    position: [pond.x, 0.0, pond.z],
    scale: [pond.width + 0.55, pond.depth + 0.55, 0.09],
    rotationY: 0,
  });
  rim.rotation.x = Math.PI / 2;

  const water = addMesh(gl, {
    parent: scene,
    geometry: geometries.sphere,
    program: materials.water,
    position: [pond.x, 0.02, pond.z],
    scale: [pond.width, pond.depth, 0.09],
    rotationY: 0,
  });
  water.rotation.x = Math.PI / 2;

  addReeds(world);
  addLilyPads(world);
}

function addReeds(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const { pond } = FARM_LAYOUT;
  // Reeds cluster along the bank, mostly around the western and northern rim.
  const reeds: Array<[number, number, number]> = [
    [pond.x - pond.width / 2 - 0.1, pond.z - 0.28, 0.9],
    [pond.x - pond.width / 2 - 0.18, pond.z + 0.05, 1.15],
    [pond.x - pond.width / 2 - 0.04, pond.z + 0.34, 0.8],
    [pond.x - 0.55, pond.z - pond.depth / 2 - 0.12, 1.0],
    [pond.x - 0.15, pond.z - pond.depth / 2 - 0.2, 0.75],
    [pond.x + 0.65, pond.z - pond.depth / 2 - 0.1, 0.95],
    [pond.x + pond.width / 2 + 0.05, pond.z + 0.2, 0.85],
    [pond.x + 0.3, pond.z + pond.depth / 2 + 0.08, 0.7],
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
    [pond.x + 0.55, pond.z + 0.12, 0.34],
    [pond.x + 0.2, pond.z - 0.2, 0.26],
    [pond.x + 0.85, pond.z - 0.18, 0.22],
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

function addGate(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const { gate } = FARM_LAYOUT;
  // Two closed wooden leaves at the gate opening.
  for (const side of [-0.5, 0.5]) {
    addMesh(gl, {
      parent: scene,
      geometry: geometries.box,
      program: materials.gate,
      position: [gate.x + side, 0.5, gate.z],
      scale: [gate.width / 2 - 0.08, 1.0, 0.16],
    });
    addMesh(gl, {
      parent: scene,
      geometry: geometries.box,
      program: materials.gate,
      position: [gate.x + side, 0.8, gate.z],
      scale: [gate.width / 2 - 0.08, 0.12, 0.2],
    });
    addMesh(gl, {
      parent: scene,
      geometry: geometries.box,
      program: materials.gate,
      position: [gate.x + side, 0.25, gate.z],
      scale: [gate.width / 2 - 0.08, 0.12, 0.2],
    });
  }
  for (const edge of [-1, 1]) {
    addMesh(gl, {
      parent: scene,
      geometry: geometries.box,
      program: materials.fenceDark,
      position: [gate.x + edge * (gate.width / 2 + 0.05), 0.7, gate.z],
      scale: [0.26, 1.4, 0.26],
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

  addDirtPaths(world);
  addCornfield(world);
  addPond(world);
  addGate(world);

  const patches: Array<[number, number, number, number]> = [
    [-9.8, 2.8, 2.2, 1.8],
    [-0.4, -4.2, 2.4, 1.5],
    [6.6, -6.2, 2.2, 1.2],
    [11.0, -1.0, 1.8, 2.0],
  ];
  for (const [x, z, width, depth] of patches) {
    const patch = addMesh(gl, {
      parent: scene,
      geometry: geometries.ground,
      program: materials.grassDark,
      position: [x, 0.003, z],
      scale: [width / GROUND_WIDTH, depth / GROUND_DEPTH, 1],
    });
    patch.rotation.x = -Math.PI / 2;
  }

  createPerimeterFence(world);
  addForestBoundary(world, 'east');
  addForestBoundary(world, 'west');
}
