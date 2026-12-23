import * as THREE from 'three';
import {
  CUSTOMER_PAVEMENT_TILE_RECT,
  CUSTOMER_ROAD_TILE_RECT,
  FARM_BOUNDS,
  FARM_LAYOUT,
  TILE_SIZE,
  TRUCK_GATE_TILE_RECT,
  tileRectToWorld,
  WILDFLOWER_TILES,
} from '../../game';
import { addMesh } from '../core/mesh';
import {
  CUSTOMER_PAVEMENT,
  CUSTOMER_ROAD,
  isOnCustomerRoadCorridor,
} from '../core/road-layout';
import { type FarmWorld, GROUND_DEPTH, GROUND_WIDTH } from '../core/world';
import { getWheatModelAssets } from './corn-model';
import { createPerimeterFence } from './fence';
import { createGroundMaterial } from './ground-textures';

const PAVEMENT_BOUNDS = tileRectToWorld(CUSTOMER_PAVEMENT_TILE_RECT);
const ROAD_BOUNDS = tileRectToWorld(CUSTOMER_ROAD_TILE_RECT);
const TRUCK_GATE_BOUNDS = tileRectToWorld(TRUCK_GATE_TILE_RECT);

function addPavementSurface(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const { z: roadZ, depth: roadDepth } = CUSTOMER_ROAD;
  const roadNorthEdge = roadZ - roadDepth / 2;
  const roadSouthEdge = roadZ + roadDepth / 2;
  const pavementDepth = CUSTOMER_PAVEMENT.endZ - CUSTOMER_PAVEMENT.startZ;
  const pavementZ = (CUSTOMER_PAVEMENT.startZ + CUSTOMER_PAVEMENT.endZ) / 2;
  const pavementWidth = PAVEMENT_BOUNDS.maxX - PAVEMENT_BOUNDS.minX;
  const pavementCenterX = (PAVEMENT_BOUNDS.minX + PAVEMENT_BOUNDS.maxX) / 2;

  // Paved customer row between the fence and the road, drawn from the shared
  // map tile rect so it always spans the decorated map edges.
  const pavement = addMesh(gl, {
    parent: scene,
    geometry: geometries.ground,
    program: materials.sidewalk,
    position: [pavementCenterX, 0.004, pavementZ],
    scale: [pavementWidth / GROUND_WIDTH, pavementDepth / GROUND_DEPTH, 1],
  });
  pavement.rotation.x = -Math.PI / 2;
  // Pavement joints sit on the 1×1 tile edges across the paved row.
  for (
    let x = PAVEMENT_BOUNDS.minX;
    x <= PAVEMENT_BOUNDS.maxX;
    x += TILE_SIZE
  ) {
    addMesh(gl, {
      parent: scene,
      geometry: geometries.box,
      program: materials.sidewalkJoint,
      position: [x, 0.012, pavementZ],
      scale: [0.05, 0.02, pavementDepth],
    });
  }

  const roadWidth = ROAD_BOUNDS.maxX - ROAD_BOUNDS.minX;
  const road = addMesh(gl, {
    parent: scene,
    geometry: geometries.ground,
    program: materials.road,
    position: [(ROAD_BOUNDS.minX + ROAD_BOUNDS.maxX) / 2, 0.003, roadZ],
    scale: [roadWidth / GROUND_WIDTH, roadDepth / GROUND_DEPTH, 1],
  });
  road.rotation.x = -Math.PI / 2;

  // Curbs frame the lane and separate the road from the pavement.
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.curb,
    position: [pavementCenterX, 0.05, roadNorthEdge - 0.02],
    scale: [pavementWidth, 0.1, 0.1],
  });
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.curb,
    position: [
      (ROAD_BOUNDS.minX + ROAD_BOUNDS.maxX) / 2,
      0.05,
      roadSouthEdge + 0.04,
    ],
    scale: [roadWidth, 0.1, 0.12],
  });
  // Dashed centre line dividing the two traffic directions.
  for (let x = ROAD_BOUNDS.minX; x <= ROAD_BOUNDS.maxX; x += 2) {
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

  // The truck gate strip sits on the top edge of the crosswalk cell.
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.gate,
    position: [
      (TRUCK_GATE_BOUNDS.minX + TRUCK_GATE_BOUNDS.maxX) / 2,
      0.06,
      (TRUCK_GATE_BOUNDS.minZ + TRUCK_GATE_BOUNDS.maxZ) / 2,
    ],
    scale: [
      TRUCK_GATE_BOUNDS.maxX - TRUCK_GATE_BOUNDS.minX,
      0.12,
      TRUCK_GATE_BOUNDS.maxZ - TRUCK_GATE_BOUNDS.minZ,
    ],
  });
}

function addWheatField(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const { wheatField } = FARM_LAYOUT;
  const fieldRect = wheatField.rect;
  const minX = fieldRect.tx;
  const maxX = fieldRect.tx + fieldRect.tw;
  const centerX = (minX + maxX) / 2;
  const centerZ = (wheatField.minZ + wheatField.maxZ) / 2;
  const depth = wheatField.maxZ - wheatField.minZ;

  addMesh(gl, {
    parent: scene,
    geometry: geometries.ground,
    program: materials.cornSoil,
    position: [centerX, 0.001, centerZ],
    scale: [(maxX - minX) / GROUND_WIDTH, depth / GROUND_DEPTH, 1],
    rotationY: 0,
  }).rotation.x = -Math.PI / 2;

  // Rows of low-poly wheat plants at the northern natural boundary, drawn as
  // one InstancedMesh of the shared merged wheat-plant geometry so the field
  // is cheap to render.
  const assets = getWheatModelAssets(world);
  const rowCount = 10;
  const stalkCount = 44;
  const total = rowCount * stalkCount;
  const plantMesh = new THREE.InstancedMesh(
    assets.plantGeometry,
    assets.plantMaterial,
    total,
  );
  // The background field is hundreds of instances; keep it out of the shadow
  // pass (the player-facing wheat field still casts shadows).
  plantMesh.castShadow = false;
  plantMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let index = 0;
  for (let row = 0; row < rowCount; row += 1) {
    const z = wheatField.minZ + 0.6 + (row * (depth - 1.2)) / (rowCount - 1);
    for (let col = 0; col < stalkCount; col += 1) {
      const x = minX + 0.3 + (col * (maxX - minX - 0.6)) / (stalkCount - 1);
      const scale = 0.95 + ((row + col) % 3) * 0.12;
      dummy.position.set(x, 0, z);
      dummy.scale.set(scale, scale, scale);
      dummy.rotation.set(0, ((row * 17 + col * 31) % 7) * 0.9, 0);
      dummy.updateMatrix();
      plantMesh.setMatrixAt(index, dummy.matrix);
      index += 1;
    }
  }
  plantMesh.instanceMatrix.needsUpdate = true;
  scene.add(plantMesh);
}

function addForestBoundary(world: FarmWorld, side: 'east' | 'west') {
  const { gl, scene, geometries, materials } = world;
  // Multi-row forest belts sit well outside the fence and extend past the
  // viewport, so the screen stays filled when the worker stands at an edge.
  const baseX = side === 'west' ? -16.4 : 16.4;
  const direction = side === 'west' ? -1 : 1;
  const rows = 4;
  const zPositions = Array.from(
    { length: 15 },
    (_, index) => FARM_BOUNDS.minZ - 1.6 + index * 2.6,
  );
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

function addDuck(world: FarmWorld): THREE.Group {
  const { gl, scene, geometries, materials } = world;
  const duck = new THREE.Group();
  scene.add(duck);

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

const DUCK_ORBIT_SPEED = 0.55;

function updatePondDuck(duck: THREE.Group, elapsed: number): void {
  const { pond } = FARM_LAYOUT;
  // Orbit stays inside the 5×3 pond basin with room for the duck's body.
  const orbitX = Math.max(0.6, pond.width / 2 - 0.85);
  const orbitZ = Math.max(0.4, pond.depth / 2 - 0.65);
  const angle = elapsed * DUCK_ORBIT_SPEED;
  const x = pond.x + Math.cos(angle) * orbitX;
  const z = pond.z + Math.sin(angle) * orbitZ;
  duck.position.set(x, 0.03 + Math.sin(elapsed * 3.2) * 0.015, z);
  duck.rotation.y = Math.atan2(
    -Math.sin(angle) * orbitX,
    Math.cos(angle) * orbitZ,
  );
}

export interface GateLeaves {
  left: THREE.Group;
  right: THREE.Group;
}

/**
 * Two swinging wooden leaves at the gate opening, each pivoting on its outer
 * hinge post. Closed at rest; `setGateOpen` rotates them inward/outward.
 */
function addGate(world: FarmWorld): GateLeaves {
  const { gl, scene, geometries, materials } = world;
  const { gate } = FARM_LAYOUT;
  const leaves: GateLeaves = {
    left: new THREE.Group(),
    right: new THREE.Group(),
  };
  leaves.left.position.set(gate.x - gate.width / 2, 0, gate.z);
  leaves.right.position.set(gate.x + gate.width / 2, 0, gate.z);
  scene.add(leaves.left, leaves.right);
  const leafWidth = gate.width / 2 - 0.08;
  for (const [leaf, direction] of [
    [leaves.left, 1],
    [leaves.right, -1],
  ] as const) {
    const centerX = (leafWidth / 2) * direction;
    addMesh(gl, {
      parent: leaf,
      geometry: geometries.box,
      program: materials.gate,
      position: [centerX, 0.5, 0],
      scale: [leafWidth, 1.0, 0.16],
    });
    addMesh(gl, {
      parent: leaf,
      geometry: geometries.box,
      program: materials.gate,
      position: [centerX, 0.8, 0],
      scale: [leafWidth, 0.12, 0.2],
    });
    addMesh(gl, {
      parent: leaf,
      geometry: geometries.box,
      program: materials.gate,
      position: [centerX, 0.25, 0],
      scale: [leafWidth, 0.12, 0.2],
    });
    // Diagonal brace for the plank-gate look.
    const brace = addMesh(gl, {
      parent: leaf,
      geometry: geometries.box,
      program: materials.gate,
      position: [centerX, 0.52, 0.02],
      scale: [leafWidth * 0.95, 0.09, 0.06],
    });
    brace.rotation.z = direction * 0.46;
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
  return leaves;
}

function addWildflowers(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const clusters: Array<[number, number]> = WILDFLOWER_TILES.map(
    ({ tx, tz }) => [tx + 0.5, tz + 0.5],
  );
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
  duck: THREE.Group;
  gate: GateLeaves;
}

export function createStaticEnvironment(world: FarmWorld): StaticEnvironment {
  const { gl, scene, geometries } = world;
  // Grass and the dirt path network are baked into one ground texture so the
  // paths cannot z-fight or restart their tiling at patch seams. Keep the
  // material on the world palette so it is disposed with the shared materials.
  const groundMaterial = createGroundMaterial(
    gl?.capabilities?.maxTextureSize ?? 2048,
  );
  world.materials.grass = groundMaterial;

  const groundMesh = addMesh(gl, {
    parent: scene,
    geometry: geometries.ground,
    program: groundMaterial,
    position: [0, -0.01, 0],
    scale: [1, 1, 1],
  });
  groundMesh.rotation.x = -Math.PI / 2;

  addPavementSurface(world);
  addWheatField(world);
  addPond(world);
  const gate = addGate(world);

  addWildflowers(world);
  createPerimeterFence(world);
  addForestBoundary(world, 'east');
  addForestBoundary(world, 'west');
  const duck = addDuck(world);
  return { duck, gate };
}

export function updateStaticEnvironment(
  environment: StaticEnvironment,
  elapsed: number,
  gateOpen = 0,
): void {
  updatePondDuck(environment.duck, elapsed);
  // Swing both leaves open around their hinge posts (0 = closed, 1 = open).
  const angle = Math.min(1, Math.max(0, gateOpen)) * 1.35;
  // Leaves swing outward (south) so the open gate clears the parked truck.
  environment.gate.left.rotation.y = angle;
  environment.gate.right.rotation.y = -angle;
}
