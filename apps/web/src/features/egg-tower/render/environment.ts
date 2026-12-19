import { Transform } from 'ogl';
import { FARM_LAYOUT } from '../game';
import { createPerimeterFence } from './fence';
import { addMesh } from './mesh';
import {
  CUSTOMER_PAVEMENT,
  CUSTOMER_ROAD,
  isOnCustomerRoadCorridor,
} from './road-layout';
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

function addCustomerRoad(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const { z: roadZ, depth: roadDepth } = CUSTOMER_ROAD;
  const roadNorthEdge = roadZ - roadDepth / 2;
  const roadSouthEdge = roadZ + roadDepth / 2;

  // Broad paved pavement between the fence and the road so the whole queue
  // can wait on it.
  const pavementDepth = CUSTOMER_PAVEMENT.endZ - CUSTOMER_PAVEMENT.startZ;
  const pavementZ = (CUSTOMER_PAVEMENT.startZ + CUSTOMER_PAVEMENT.endZ) / 2;
  const pavement = addMesh(gl, {
    parent: scene,
    geometry: geometries.ground,
    program: materials.sidewalk,
    position: [0, 0.004, pavementZ],
    scale: [1, pavementDepth / GROUND_DEPTH, 1],
  });
  pavement.rotation.x = -Math.PI / 2;
  for (let x = -16.8; x <= 16.8; x += 1.8) {
    addMesh(gl, {
      parent: scene,
      geometry: geometries.box,
      program: materials.sidewalkJoint,
      position: [x, 0.012, pavementZ],
      scale: [0.05, 0.02, pavementDepth],
    });
  }

  const road = addMesh(gl, {
    parent: scene,
    geometry: geometries.ground,
    program: materials.road,
    position: [0, 0.003, roadZ],
    scale: [1, roadDepth / GROUND_DEPTH, 1],
  });
  road.rotation.x = -Math.PI / 2;

  // Curbs frame the lane and separate the road from the pavement.
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.curb,
    position: [0, 0.05, roadNorthEdge - 0.02],
    scale: [GROUND_WIDTH, 0.1, 0.1],
  });
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.curb,
    position: [0, 0.05, roadSouthEdge + 0.04],
    scale: [GROUND_WIDTH, 0.1, 0.12],
  });
  // Dashed centre line dividing the two traffic directions.
  for (let x = -16.5; x <= 16.5; x += 2.2) {
    addMesh(gl, {
      parent: scene,
      geometry: geometries.box,
      program: materials.roadLine,
      position: [x, 0.02, roadZ],
      scale: [1.05, 0.02, 0.12],
    });
  }
  // Passing arrows painted in each lane.
  for (const direction of [-1, 1] as const) {
    const laneZ = roadZ + direction * CUSTOMER_ROAD.laneOffset;
    for (let x = -12; x <= 12; x += 6) {
      const arrow = addMesh(gl, {
        parent: scene,
        geometry: geometries.box,
        program: materials.roadArrow,
        position: [x, 0.022, laneZ],
        scale: [0.5, 0.02, 0.08],
      });
      arrow.rotation.y = direction > 0 ? 0 : Math.PI;
      for (const side of [-1, 1]) {
        const head = addMesh(gl, {
          parent: scene,
          geometry: geometries.box,
          program: materials.roadArrow,
          position: [x + direction * 0.34, 0.022, laneZ + side * 0.1],
          scale: [0.34, 0.02, 0.08],
        });
        head.rotation.y = direction * side * 0.75;
      }
    }
  }
}

function addDirtPaths(world: FarmWorld) {
  const paths: PatchSpec[] = [
    // Front approach along the fence linking the stand, gate and yard.
    { x: 0, z: 5.85, width: 32, depth: 0.95 },
    // Main north-south walkway from the gate up past the coops.
    { x: 0.6, z: -2.4, width: 0.85, depth: 17 },
    // Link the stand straight up to the barn kitchen.
    { x: -3.4, z: 1.4, width: 0.85, depth: 8.2 },
    // Branch to the barn kitchen window.
    { x: -5.0, z: -2.6, width: 5.4, depth: 0.8 },
    // East link to the coops and their front corridors.
    { x: 6.5, z: -5.2, width: 0.85, depth: 10.4 },
    { x: 3.4, z: -6.9, width: 6.0, depth: 0.8 },
    { x: 3.4, z: -1.9, width: 6.0, depth: 0.8 },
    { x: 6.5, z: -8.4, width: 6.4, depth: 0.8 },
    { x: 6.5, z: -3.4, width: 6.4, depth: 0.8 },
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
  const minX = -19;
  const maxX = 19;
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
  const baseX = side === 'west' ? -13.6 : 13.6;
  const direction = side === 'west' ? -1 : 1;
  const rows = 4;
  const zPositions = [-12.4, -9.8, -7.2, -4.6, -2.0, 0.6, 3.2, 5.8, 8.4];
  for (let row = 0; row < rows; row += 1) {
    const x = baseX + direction * row * 2.1;
    zPositions.forEach((z, index) => {
      const scale = 1.15 + ((index + row) % 3) * 0.25;
      const jitterX = (index + row) % 2 === 0 ? 0 : direction * 0.7;
      const jitterZ = (index % 2 === 0 ? 0 : 0.6) + row * 0.25;
      const treeZ = z + jitterZ;
      if (isOnCustomerRoadCorridor(treeZ)) {
        return;
      }
      addMesh(gl, {
        parent: scene,
        geometry: geometries.cylinder,
        program: materials.treeTrunk,
        position: [x + jitterX, 0.55 * scale, treeZ],
        scale: [0.3 * scale, 1.1 * scale, 0.3 * scale],
      });
      addMesh(gl, {
        parent: scene,
        geometry: geometries.sphere,
        program: materials.treeCrown,
        position: [x + jitterX, 1.55 * scale, treeZ],
        scale: [1.5 * scale, 1.6 * scale, 1.5 * scale],
      });
      addMesh(gl, {
        parent: scene,
        geometry: geometries.sphere,
        program: materials.treeCrownLight,
        position: [
          x + jitterX + 0.3 * scale,
          1.95 * scale,
          treeZ - 0.2 * scale,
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

function addDuck(world: FarmWorld): Transform {
  const { gl, scene, geometries, materials } = world;
  const duck = new Transform();
  duck.setParent(scene);

  addMesh(gl, {
    parent: duck,
    geometry: geometries.sphere,
    program: materials.duck,
    position: [0, 0.14, 0],
    scale: [0.34, 0.24, 0.5],
  });
  addMesh(gl, {
    parent: duck,
    geometry: geometries.sphere,
    program: materials.duck,
    position: [0, 0.32, 0.2],
    scale: [0.22, 0.22, 0.22],
  });
  addMesh(gl, {
    parent: duck,
    geometry: geometries.box,
    program: materials.chickenBeak,
    position: [0, 0.29, 0.34],
    scale: [0.11, 0.05, 0.14],
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: duck,
      geometry: geometries.sphere,
      program: materials.barnWindow,
      position: [side * 0.08, 0.35, 0.3],
      scale: [0.035, 0.035, 0.035],
    });
  }
  // Green head patch and a tiny tail.
  addMesh(gl, {
    parent: duck,
    geometry: geometries.sphere,
    program: materials.duckHead,
    position: [0, 0.37, 0.17],
    scale: [0.2, 0.16, 0.18],
  });
  addMesh(gl, {
    parent: duck,
    geometry: geometries.box,
    program: materials.duck,
    position: [0, 0.17, -0.28],
    scale: [0.12, 0.1, 0.16],
  });
  return duck;
}

const DUCK_ORBIT_RADIUS_X = 1.25;
const DUCK_ORBIT_RADIUS_Z = 0.62;
const DUCK_ORBIT_SPEED = 0.55;

function updatePondDuck(duck: Transform, elapsed: number): void {
  const { pond } = FARM_LAYOUT;
  const angle = elapsed * DUCK_ORBIT_SPEED;
  const x = pond.x + Math.cos(angle) * DUCK_ORBIT_RADIUS_X;
  const z = pond.z + Math.sin(angle) * DUCK_ORBIT_RADIUS_Z;
  duck.position.set(x, 0.03 + Math.sin(elapsed * 3.2) * 0.015, z);
  duck.rotation.y = Math.atan2(
    -Math.sin(angle) * DUCK_ORBIT_RADIUS_X,
    Math.cos(angle) * DUCK_ORBIT_RADIUS_Z,
  );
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

function addWildflowers(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const clusters: Array<[number, number]> = [
    [-9.6, 3.1],
    [-8.9, 2.4],
    [-0.5, -4.2],
    [6.2, -10.4],
    [6.9, -10.2],
    [10.8, -1.0],
    [-4.5, 2.2],
    [2.0, 2.8],
    [1.5, -9.6],
    [9.8, -9.8],
  ];
  for (const [x, z] of clusters) {
    for (let index = 0; index < 3; index += 1) {
      const offsetX = (index - 1) * 0.24;
      const offsetZ = ((index * 7) % 3) * 0.16 - 0.16;
      addMesh(gl, {
        parent: scene,
        geometry: geometries.sphere,
        program: materials.cornLeaf,
        position: [x + offsetX, 0.06, z + offsetZ],
        scale: [0.22, 0.12, 0.22],
      });
      addMesh(gl, {
        parent: scene,
        geometry: geometries.sphere,
        program: index % 2 === 0 ? materials.star : materials.egg,
        position: [x + offsetX, 0.15, z + offsetZ],
        scale: [0.12, 0.11, 0.12],
      });
    }
  }
}

export interface StaticEnvironment {
  duck: Transform;
}

export function createStaticEnvironment(world: FarmWorld): StaticEnvironment {
  const { gl, scene, geometries, materials } = world;

  const groundMesh = addMesh(gl, {
    parent: scene,
    geometry: geometries.ground,
    program: materials.grass,
    position: [0, -0.01, 0],
    scale: [1, 1, 1],
  });
  groundMesh.rotation.x = -Math.PI / 2;

  addCustomerRoad(world);
  addDirtPaths(world);
  addCornfield(world);
  addPond(world);
  addGate(world);

  addWildflowers(world);
  createPerimeterFence(world);
  addForestBoundary(world, 'east');
  addForestBoundary(world, 'west');
  const duck = addDuck(world);
  return { duck };
}

export function updateStaticEnvironment(
  environment: StaticEnvironment,
  elapsed: number,
): void {
  updatePondDuck(environment.duck, elapsed);
}
