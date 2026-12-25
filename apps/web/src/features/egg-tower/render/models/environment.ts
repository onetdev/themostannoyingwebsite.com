import * as THREE from 'three';
import {
  buildSurfaceMap,
  CUSTOMER_ROAD_TILE_RECT,
  FARM_BOUNDS,
  FARM_LAYOUT,
  type SurfaceMap,
  TRUCK_GATE_TILE_RECT,
  tileRectToWorld,
  WILDFLOWER_TILES,
} from '../../game';
import { addMesh } from '../core/mesh';
import { CUSTOMER_ROAD, isOnCustomerRoadCorridor } from '../core/road-layout';
import type { FarmWorld } from '../core/world';
import { createAtlasTexture } from '../world/atlas';
import { createWaterPlane } from '../world/water';
import { applyWindSway, createWindUniforms } from '../world/wind';
import { getWheatModelAssets } from './corn-model';
import { createPerimeterFence } from './fence';

const TRUCK_GATE_BOUNDS = tileRectToWorld(TRUCK_GATE_TILE_RECT);
const ROAD_BOUNDS = tileRectToWorld(CUSTOMER_ROAD_TILE_RECT);

/**
 * Island terrain material: one atlas-textured toon material covering the whole
 * merged terrain mesh. Blends the surface atlas with the shared toon gradient
 * so the island still reads banded under the sun.
 */
function createTerrainMaterial(world: FarmWorld): THREE.MeshToonMaterial {
  const { materials } = world;
  const base = materials.grass.clone();
  base.name = 'terrain';
  base.userData.eggTowerOwned = true;
  const atlas = createAtlasTexture();
  if (atlas) {
    base.map = atlas;
    base.color = new THREE.Color('#ffffff');
  }
  return base;
}

/** Paints instanced grass tufts on grass cells? Not needed — atlas handles it. */

/**
 * Adds the merged terrain island (one mesh from the surface matrix) and the
 * surrounding water plane. Terrain includes grass, dirt, rocky path, sidewalk,
 * road and pond water cells; buildings/props/actors are overlays on top.
 */
function addTerrain(world: FarmWorld, surfaceMap: SurfaceMap) {
  const { gl, scene, geometries } = world;
  const terrainMaterial = createTerrainMaterial(world);
  world.materials.terrain = terrainMaterial;
  addMesh(gl, {
    parent: scene,
    geometry: geometries.island,
    program: terrainMaterial,
    position: [0, 0, 0],
    scale: [1, 1, 1],
    castShadow: false,
    receiveShadow: true,
  });
  const water = createWaterPlane(surfaceMap);
  scene.add(water.mesh);
  world.extraDisposers?.push(() => {
    water.mesh.geometry.dispose();
    water.material.dispose();
    if (terrainMaterial.map) {
      terrainMaterial.map.dispose();
    }
    terrainMaterial.dispose();
  });
  return water;
}

function addRoadMarkings(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const { z: roadZ, depth: roadDepth } = CUSTOMER_ROAD;
  const roadWidth = ROAD_BOUNDS.maxX - ROAD_BOUNDS.minX;
  const roadCenterX = (ROAD_BOUNDS.minX + ROAD_BOUNDS.maxX) / 2;
  const roadNorthEdge = roadZ - roadDepth / 2;
  const roadSouthEdge = roadZ + roadDepth / 2;

  // Curbs frame the lane and separate the road from the pavement.
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.curb,
    position: [roadCenterX, 0.05, roadNorthEdge - 0.02],
    scale: [roadWidth, 0.1, 0.1],
  });
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.curb,
    position: [roadCenterX, 0.05, roadSouthEdge + 0.04],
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
    scale: [(maxX - minX) / 76, depth / 64, 1],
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

/** Outermost trunk centre inset from the island edge, in world units. */
const FOREST_EDGE_INSET = 1.3;
/** Row spacing, stepping inward from the outermost row. */
const FOREST_ROW_STEP = 1.85;
/** Maximum forest rows per side. */
const FOREST_MAX_ROWS = 4;
/** Outward X jitter applied to every second tree in a row. */
const FOREST_JITTER = 0.7;
/** Minimum gap kept between a trunk centre and the fence line. */
const FOREST_FENCE_GAP = 0.5;
/** Z spacing between trees along a belt. */
const FOREST_Z_SPACING = 2.6;

/**
 * Instanced forest belts dressing the island's east/west decor grass.
 *
 * Positions derive from the island footprint (`surfaceMap.bounds`), so every
 * trunk stands on the slab — the outer row is inset from the rim and rows step
 * inward toward the farm fence, stopping before they reach it. All trees share
 * three InstancedMesh draw calls (trunk, crown, light crown) instead of ~180
 * individual meshes, and the crown materials get the wind vertex sway (see
 * `world/wind.ts`). Canopy overhang past the rim is accepted; trunk roots stay
 * planted.
 */
interface ForestTree {
  x: number;
  z: number;
  scale: number;
}

interface ForestGrid {
  baseX: number;
  direction: number;
  rows: number;
  zStart: number;
  zEnd: number;
  zCount: number;
}

function forestGrid(
  bounds: SurfaceMap['bounds'],
  side: 'east' | 'west',
): ForestGrid {
  const direction = side === 'west' ? -1 : 1;
  const edgeX = side === 'west' ? bounds.minTX : bounds.maxTX;
  const baseX = edgeX - direction * FOREST_EDGE_INSET;
  const fenceX =
    side === 'west'
      ? FARM_BOUNDS.minX - FOREST_FENCE_GAP
      : FARM_BOUNDS.maxX + FOREST_FENCE_GAP;
  const zStart = bounds.minTZ + FOREST_EDGE_INSET;
  const zEnd = bounds.maxTZ - FOREST_EDGE_INSET;
  return {
    baseX,
    direction,
    rows: Math.max(
      1,
      Math.min(
        FOREST_MAX_ROWS,
        Math.floor(Math.abs(fenceX - baseX) / FOREST_ROW_STEP) + 1,
      ),
    ),
    zStart,
    zEnd,
    zCount: Math.max(1, Math.floor((zEnd - zStart) / FOREST_Z_SPACING) + 1),
  };
}

function rowTrees(grid: ForestGrid, row: number): ForestTree[] {
  const x = grid.baseX - grid.direction * row * FOREST_ROW_STEP;
  const trees: ForestTree[] = [];
  for (let index = 0; index < grid.zCount; index += 1) {
    const z = grid.zStart + index * FOREST_Z_SPACING;
    const scale = 1.15 + ((index + row) % 3) * 0.25;
    const jitterX =
      (index + row) % 2 === 0 ? 0 : grid.direction * FOREST_JITTER;
    const jitterZ = (index % 2 === 0 ? 0 : 0.6) + row * 0.25;
    const treeZ = z + jitterZ;
    if (treeZ > grid.zEnd || isOnCustomerRoadCorridor(treeZ)) {
      continue;
    }
    trees.push({ x: x + jitterX, z: treeZ, scale });
  }
  return trees;
}

/** Walks the forest belt grid, keeping every trunk on the island footprint. */
function collectForestTrees(
  bounds: SurfaceMap['bounds'],
  side: 'east' | 'west',
): ForestTree[] {
  const grid = forestGrid(bounds, side);
  const trees: ForestTree[] = [];
  for (let row = 0; row < grid.rows; row += 1) {
    trees.push(...rowTrees(grid, row));
  }
  return trees;
}

function addForestBoundary(
  world: FarmWorld,
  surfaceMap: SurfaceMap,
  side: 'east' | 'west',
) {
  const { scene, geometries, materials, wind } = world;
  const trees = collectForestTrees(surfaceMap.bounds, side);

  const trunkMaterial = materials.treeTrunk;
  const crownMaterial = materials.treeCrown.clone();
  crownMaterial.userData.eggTowerOwned = true;
  const crownLightMaterial = materials.treeCrownLight.clone();
  crownLightMaterial.userData.eggTowerOwned = true;
  if (wind) {
    applyWindSway(crownMaterial, wind);
    applyWindSway(crownLightMaterial, wind);
  }

  const trunks = new THREE.InstancedMesh(
    geometries.cylinder,
    trunkMaterial,
    trees.length,
  );
  const crowns = new THREE.InstancedMesh(
    geometries.sphere,
    crownMaterial,
    trees.length,
  );
  const crownLights = new THREE.InstancedMesh(
    geometries.sphere,
    crownLightMaterial,
    trees.length,
  );
  const dummy = new THREE.Object3D();
  trees.forEach((tree, index) => {
    const { x, z, scale } = tree;
    dummy.position.set(x, 0.55 * scale, z);
    dummy.scale.set(0.3 * scale, 1.1 * scale, 0.3 * scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(index, dummy.matrix);

    dummy.position.set(x, 1.55 * scale, z);
    dummy.scale.set(1.5 * scale, 1.6 * scale, 1.5 * scale);
    dummy.updateMatrix();
    crowns.setMatrixAt(index, dummy.matrix);

    dummy.position.set(x + 0.3 * scale, 1.95 * scale, z - 0.2 * scale);
    dummy.scale.set(scale, 1.1 * scale, scale);
    dummy.updateMatrix();
    crownLights.setMatrixAt(index, dummy.matrix);
  });
  for (const mesh of [trunks, crowns, crownLights]) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
}

function addPond(world: FarmWorld) {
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
  gate: GateLeaves;
}

export function createStaticEnvironment(world: FarmWorld): StaticEnvironment {
  // The surface matrix is the single source of truth for terrain; the merged
  // island mesh, water plane and overlay props all derive from it.
  const surfaceMap = buildSurfaceMap();
  const water = addTerrain(world, surfaceMap);
  world.water = water;
  world.wind = world.wind ?? createWindUniforms();

  addRoadMarkings(world);
  addWheatField(world);
  addPond(world);
  const gate = addGate(world);

  addWildflowers(world);
  createPerimeterFence(world);
  addForestBoundary(world, surfaceMap, 'east');
  addForestBoundary(world, surfaceMap, 'west');
  world.surfaceMap = surfaceMap;
  return { gate };
}

export interface StaticEnvironmentSyncOptions {
  /** 0 = closed, 1 = fully open. */
  gateOpen?: number;
}

export function updateStaticEnvironment(
  environment: StaticEnvironment,
  options: StaticEnvironmentSyncOptions = {},
): void {
  const gateOpen = options.gateOpen ?? 0;
  // Swing both leaves open around their hinge posts (0 = closed, 1 = open).
  const angle = Math.min(1, Math.max(0, gateOpen)) * 1.35;
  // Leaves swing outward (south) so the open gate clears the parked truck.
  environment.gate.left.rotation.y = angle;
  environment.gate.right.rotation.y = -angle;
}
