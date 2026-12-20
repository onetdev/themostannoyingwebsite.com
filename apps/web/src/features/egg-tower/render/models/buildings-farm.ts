import * as THREE from 'three';
import { FARM_LAYOUT, getCornClumpPositions } from '../../game';
import { addMesh } from '../core/mesh';
import type { FarmWorld } from '../core/world';
import { createCornCobMesh, getCornModelAssets } from './corn-model';

export interface CornfieldView {
  /** Per-clump source positions. */
  clumps: { x: number; z: number }[];
  /** Mature plants (merged plant geometry, instanced per clump). */
  plants: THREE.InstancedMesh;
  /** Cut stubble left behind while a clump regrows. */
  stubble: THREE.InstancedMesh;
}

export interface SiloView {
  root: THREE.Group;
  cornStack: THREE.Mesh[];
  /** Height tiers (level 1 base, level 2 mid, level 3 top + dome). */
  tiers: THREE.Group[];
}

export interface DairyView {
  root: THREE.Group;
  cows: THREE.Group[];
  milkCans: THREE.Group[];
}

export interface BakeryView {
  root: THREE.Group;
  chimney: THREE.Mesh[];
  ovenGlow: THREE.Mesh;
}

const dummy = new THREE.Object3D();

interface InstanceSpec {
  mesh: THREE.InstancedMesh;
  index: number;
  position: [number, number, number];
  scale: [number, number, number];
  rotationY?: number;
}

function addInstance({
  mesh,
  index,
  position,
  scale,
  rotationY = 0,
}: InstanceSpec): void {
  dummy.position.set(...position);
  dummy.scale.set(...scale);
  dummy.rotation.set(0, rotationY, 0);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
  mesh.instanceMatrix.needsUpdate = true;
}

const CORNFIELD_PLANT_SCALE = 1.15;
/** Stubble is the same plant mesh scaled flat and forced visible when cut. */
const CORNFIELD_STUBBLE_SCALE = 0.16;

export function createCornfield(world: FarmWorld): CornfieldView {
  const { geometries, materials, scene } = world;
  const assets = getCornModelAssets(world);
  const positions = getCornClumpPositions();
  const clumps = positions.map((p) => ({ x: p.x, z: p.z }));

  // Two plants per clump at a slight offset give the row a fuller silhouette.
  const plants = new THREE.InstancedMesh(
    assets.plantGeometry,
    assets.plantMaterial,
    clumps.length * 2,
  );
  plants.castShadow = true;
  plants.receiveShadow = true;
  const stubble = new THREE.InstancedMesh(
    geometries.cylinder,
    materials.cornSoil,
    clumps.length * 2,
  );
  stubble.castShadow = true;
  stubble.receiveShadow = true;
  scene.add(plants);
  scene.add(stubble);

  clumps.forEach((clump, index) => {
    addInstance({
      mesh: plants,
      index: index * 2,
      position: [clump.x - 0.11, 0, clump.z + 0.04],
      scale: [
        CORNFIELD_PLANT_SCALE,
        CORNFIELD_PLANT_SCALE,
        CORNFIELD_PLANT_SCALE,
      ],
      rotationY: 0.4 + (index % 5) * 0.5,
    });
    addInstance({
      mesh: plants,
      index: index * 2 + 1,
      position: [clump.x + 0.13, 0, clump.z - 0.06],
      scale: [
        CORNFIELD_PLANT_SCALE * 0.85,
        CORNFIELD_PLANT_SCALE * 0.92,
        CORNFIELD_PLANT_SCALE * 0.85,
      ],
      rotationY: 2.1 + (index % 3) * 0.6,
    });
    addInstance({
      mesh: stubble,
      index: index * 2,
      position: [clump.x - 0.11, 0.14, clump.z + 0.04],
      scale: [0.09, 0.028, 0.09],
    });
    addInstance({
      mesh: stubble,
      index: index * 2 + 1,
      position: [clump.x + 0.13, 0.135, clump.z - 0.06],
      scale: [0.08, 0.027, 0.08],
    });
  });
  return { clumps, plants, stubble };
}

interface PlantSync {
  index: number;
  x: number;
  z: number;
  scale: number;
  rotationY: number;
  cut: boolean;
  elapsed: number;
}

function syncCornPlant(view: CornfieldView, plant: PlantSync): void {
  const { index, x, z, scale, rotationY, cut, elapsed } = plant;
  const size = scale * (cut ? CORNFIELD_STUBBLE_SCALE : 1);
  addInstance({
    mesh: view.plants,
    index,
    position: [x, cut ? -2.5 : 0, z],
    scale: [size, size, size],
    rotationY,
  });
  const stubbleHeight = cut
    ? 0.028 + Math.sin(elapsed * 2 + index) * 0.002
    : 0.001;
  addInstance({
    mesh: view.stubble,
    index,
    position: [x, cut ? 0.14 : -2, z],
    scale: [cut ? 0.09 : 0.001, stubbleHeight, cut ? 0.09 : 0.001],
  });
}

export function syncCornfield(
  view: CornfieldView,
  regrowTimers: readonly number[],
  elapsed: number,
): void {
  view.clumps.forEach((clump, clumpIndex) => {
    const cut = (regrowTimers[clumpIndex] ?? 0) > 0;
    const sway = cut ? 0 : Math.sin(elapsed * 1.8 + clump.x * 0.7) * 0.045;
    for (let plantIndex = 0; plantIndex < 2; plantIndex += 1) {
      const side = plantIndex === 0 ? -1 : 1;
      const scale = CORNFIELD_PLANT_SCALE * (plantIndex === 0 ? 1 : 0.85);
      syncCornPlant(view, {
        index: clumpIndex * 2 + plantIndex,
        x: clump.x + side * 0.12,
        z: clump.z - side * 0.05,
        scale,
        rotationY: sway + (plantIndex === 0 ? 0.4 : 2.1),
        cut,
        elapsed,
      });
    }
  });
}

export function createSilo(world: FarmWorld): SiloView {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  root.position.set(FARM_LAYOUT.silo.x, 0, FARM_LAYOUT.silo.z);
  world.scene.add(root);
  root.visible = false;
  // Scale the banded silo down so its roof and ladder fit inside 2×2 tiles.
  // The scale lives on an inner group so GLB export keeps it after recentering.
  const body = new THREE.Group();
  body.scale.setScalar(0.74);
  root.add(body);

  // Silo height tiers: level 1 is a single band, level 2 adds a second band
  // and level 3 adds the dome roof. Tiers are cumulative and toggled by
  // `syncSilo`; the ladder always spans the full maximum height.
  const tierBase = new THREE.Group();
  tierBase.name = 'siloTierBase';
  body.add(tierBase);
  addMesh(gl, {
    parent: tierBase,
    geometry: geometries.cylinder,
    program: materials.silo,
    position: [0, 0.58, 0],
    scale: [1.3, 1.16, 1.3],
  });
  addMesh(gl, {
    parent: tierBase,
    geometry: geometries.cylinder,
    program: materials.siloBand,
    position: [0, 0.55, 0],
    scale: [1.34, 0.08, 1.34],
  });
  // Ladder climbs tier by tier with the silo. Rails hug the tank wall
  // (cylinder radius 0.65 at the inner body scale).
  const ladderX = -0.7;
  const addLadderSegment = (options: {
    parent: THREE.Group;
    centerY: number;
    height: number;
    rungCount: number;
    firstRungY: number;
    rungStep: number;
  }) => {
    const { parent, centerY, height, rungCount, firstRungY, rungStep } =
      options;
    for (const side of [-1, 1]) {
      addMesh(gl, {
        parent,
        geometry: geometries.box,
        program: materials.barnRoofDark,
        position: [ladderX, centerY, side * 0.14],
        scale: [0.06, height, 0.06],
      });
    }
    for (let index = 0; index < rungCount; index += 1) {
      addMesh(gl, {
        parent,
        geometry: geometries.box,
        program: materials.barnRoofDark,
        position: [ladderX, firstRungY + index * rungStep, 0],
        scale: [0.05, 0.05, 0.34],
      });
    }
  };
  addLadderSegment({
    parent: tierBase,
    centerY: 0.58,
    height: 1.16,
    rungCount: 2,
    firstRungY: 0.3,
    rungStep: 0.45,
  });
  const tierMid = new THREE.Group();
  tierMid.name = 'siloTierMid';
  body.add(tierMid);
  addMesh(gl, {
    parent: tierMid,
    geometry: geometries.cylinder,
    program: materials.silo,
    position: [0, 1.3, 0],
    scale: [1.3, 1.2, 1.3],
  });
  addMesh(gl, {
    parent: tierMid,
    geometry: geometries.cylinder,
    program: materials.siloBand,
    position: [0, 1.4, 0],
    scale: [1.34, 0.08, 1.34],
  });
  addLadderSegment({
    parent: tierMid,
    centerY: 1.76,
    height: 1.24,
    rungCount: 3,
    firstRungY: 1.3,
    rungStep: 0.42,
  });
  const tierTop = new THREE.Group();
  tierTop.name = 'siloTierTop';
  body.add(tierTop);
  addMesh(gl, {
    parent: tierTop,
    geometry: geometries.cylinder,
    program: materials.silo,
    position: [0, 2.05, 0],
    scale: [1.3, 1.3, 1.3],
  });
  addMesh(gl, {
    parent: tierTop,
    geometry: geometries.cylinder,
    program: materials.siloBand,
    position: [0, 2.25, 0],
    scale: [1.34, 0.08, 1.34],
  });
  addMesh(gl, {
    parent: tierTop,
    geometry: geometries.sphere,
    program: materials.silo,
    position: [0, 2.65, 0],
    scale: [1.38, 0.95, 1.38],
  });
  addLadderSegment({
    parent: tierTop,
    centerY: 2.48,
    height: 0.6,
    rungCount: 2,
    firstRungY: 2.36,
    rungStep: 0.24,
  });
  const cornStack: THREE.Mesh[] = [];
  for (let index = 0; index < 10; index += 1) {
    const cob = createCornCobMesh(world);
    cob.scale.setScalar(0.5);
    cob.position.set(
      -0.66 + (index % 3) * 0.13,
      0.22 + Math.floor(index / 3) * 0.16,
      0.7,
    );
    cob.rotation.y = index * 0.9;
    cob.rotation.z = 0.12;
    cob.visible = false;
    cob.userData.eggTowerDynamic = true;
    cob.userData.eggTowerKeep = true;
    body.add(cob);
    cornStack.push(cob);
  }
  return { root, cornStack, tiers: [tierBase, tierMid, tierTop] };
}

export function syncSilo(
  view: SiloView,
  built: boolean,
  corn: number,
  level = 1,
): void {
  view.root.visible = built;
  const clampedLevel = Math.max(
    1,
    Math.min(view.tiers.length, Math.floor(level)),
  );
  view.tiers.forEach((tier, index) => {
    tier.visible = built && index < clampedLevel;
  });
  const shown = Math.min(view.cornStack.length, Math.ceil(corn / 2));
  view.cornStack.forEach((cob, index) => {
    cob.visible = built && index < shown;
  });
}

export function createDairy(world: FarmWorld): DairyView {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  root.position.set(FARM_LAYOUT.dairy.x, 0, FARM_LAYOUT.dairy.z);
  world.scene.add(root);
  root.visible = false;

  // Fenced pasture pad with a small shed and milk cans.
  for (const [x, sx] of [
    [-1.9, 0.1],
    [1.9, 0.1],
  ] as const) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.fence,
      position: [x, 0.35, 0],
      scale: [sx, 0.7, 2.8],
    });
  }
  for (const z of [-1.4, 1.4]) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.fence,
      position: [0, 0.35, z],
      scale: [3.8, 0.7, 0.08],
    });
  }
  // Small milking shed at the back.
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.barn,
    position: [-1.1, 0.6, -0.65],
    scale: [1.3, 1.2, 1.1],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.gable,
    program: materials.barnRoof,
    position: [-1.1, 1.25, -0.65],
    scale: [1.4, 0.6, 1.2],
  });
  const milkCans: THREE.Group[] = [];
  for (const [x, z] of [
    [0.9, -0.9],
    [1.3, -0.7],
    [1.1, -0.4],
  ] as const) {
    const can = new THREE.Group();
    can.name = 'milkCan';
    can.position.set(x, 0, z);
    can.userData.eggTowerDynamic = true;
    can.userData.eggTowerKeep = true;
    root.add(can);
    addMesh(gl, {
      parent: can,
      geometry: geometries.cylinder,
      program: materials.silo,
      position: [0, 0.24, 0],
      scale: [0.3, 0.48, 0.3],
    });
    addMesh(gl, {
      parent: can,
      geometry: geometries.cylinder,
      program: materials.siloBand,
      position: [0, 0.5, 0],
      scale: [0.24, 0.08, 0.24],
    });
    can.visible = false;
    milkCans.push(can);
  }
  const cows: THREE.Group[] = [];
  for (const x of [-0.2, 0.7]) {
    const cow = new THREE.Group();
    cow.name = 'cow';
    cow.position.set(x, 0, 0.35);
    cow.userData.eggTowerDynamic = true;
    cow.userData.eggTowerKeep = true;
    root.add(cow);
    addMesh(gl, {
      parent: cow,
      geometry: geometries.sphere,
      program: materials.egg,
      position: [0, 0.45, 0],
      scale: [0.75, 0.55, 1.05],
    });
    addMesh(gl, {
      parent: cow,
      geometry: geometries.sphere,
      program: materials.barnDark,
      position: [0, 0.55, -0.1],
      scale: [0.4, 0.3, 0.5],
    });
    addMesh(gl, {
      parent: cow,
      geometry: geometries.sphere,
      program: materials.egg,
      position: [0, 0.62, 0.55],
      scale: [0.4, 0.4, 0.45],
    });
    for (const sx of [-0.2, 0.2]) {
      for (const sz of [-0.32, 0.32]) {
        addMesh(gl, {
          parent: cow,
          geometry: geometries.box,
          program: materials.barnDark,
          position: [sx, 0.14, sz],
          scale: [0.12, 0.28, 0.12],
        });
      }
    }
    cows.push(cow);
  }
  return { root, cows, milkCans };
}

export function syncDairy(
  view: DairyView,
  built: boolean,
  milk: number,
  elapsed: number,
): void {
  view.root.visible = built;
  view.milkCans.forEach((can, index) => {
    can.visible = built && index < Math.ceil(milk);
  });
  view.cows.forEach((cow, index) => {
    cow.rotation.y = Math.sin(elapsed * 0.7 + index * 2.1) * 0.12;
  });
}

export function createBakery(world: FarmWorld): BakeryView {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  root.position.set(FARM_LAYOUT.bakery.x, 0, FARM_LAYOUT.bakery.z);
  world.scene.add(root);
  root.visible = false;

  // Small stone bakery annex with a slab roof, sign board and a brick oven.
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.bakeryWall,
    position: [0, 0.7, 0],
    scale: [1.6, 1.4, 1.3],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.gable,
    program: materials.barnRoof,
    position: [0, 1.62, 0],
    scale: [1.72, 0.62, 1.42],
  });
  // Door and loaf sign facing the path (south).
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.barnDark,
    position: [-0.32, 0.55, 0.66],
    scale: [0.5, 1.05, 0.06],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.awningCream,
    position: [0.35, 1.0, 0.67],
    scale: [0.72, 0.34, 0.05],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.corn,
    position: [0.35, 1.0, 0.71],
    scale: [0.42, 0.16, 0.05],
  });
  // Brick oven and chimney at the back.
  const ovenGlow = addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.kitchenFire,
    position: [0.52, 0.5, -0.68],
    scale: [0.46, 0.42, 0.14],
  });
  ovenGlow.userData.eggTowerDynamic = true;
  ovenGlow.userData.eggTowerKeep = true;
  ovenGlow.name = 'ovenGlow';
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.barnTrim,
    position: [0.52, 0.86, -0.68],
    scale: [0.62, 0.3, 0.26],
  });
  const chimney: THREE.Mesh[] = [];
  for (let index = 0; index < 4; index += 1) {
    const puff = addMesh(gl, {
      parent: root,
      geometry: geometries.sphere,
      program: materials.smoke,
      position: [0.52, 1.55, -0.68],
      scale: [0.16, 0.16, 0.16],
    });
    puff.visible = false;
    puff.userData.eggTowerDynamic = true;
    puff.userData.eggTowerKeep = true;
    puff.userData.eggTowerGlbExclude = true;
    chimney.push(puff);
  }
  return { root, chimney, ovenGlow };
}

export function syncBakery(
  view: BakeryView,
  built: boolean,
  active: boolean,
  elapsed: number,
): void {
  view.root.visible = built;
  if (!built) {
    return;
  }
  view.ovenGlow.visible = active;
  view.chimney.forEach((puff, index) => {
    puff.visible = active;
    if (!active) {
      return;
    }
    const phase = (((elapsed * 0.4 + index / view.chimney.length) % 1) + 1) % 1;
    puff.position.set(
      0.52 + Math.sin(phase * Math.PI * 2) * 0.12,
      1.55 + phase * 1.0,
      -0.68 + Math.cos(phase * Math.PI * 2) * 0.08,
    );
    const scale = 0.14 + phase * 0.34;
    puff.scale.set(scale, scale, scale);
  });
}
