import * as THREE from 'three';
import { FARM_LAYOUT, getCornClumpPositions } from '../game';
import { addMesh } from './mesh';
import type { FarmWorld } from './world';

export interface CornfieldView {
  /** Per-clump instance indices into the stalk/cob instanced meshes. */
  clumps: { x: number; z: number }[];
  stalks: THREE.InstancedMesh;
  cobs: THREE.InstancedMesh;
}

export interface SiloView {
  root: THREE.Group;
  cornStack: THREE.Mesh[];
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

export function createCornfield(world: FarmWorld): CornfieldView {
  const { geometries, materials, scene } = world;
  const positions = getCornClumpPositions();
  const clumps = positions.map((p) => ({ x: p.x, z: p.z }));
  const stalkGeometry = geometries.box;
  const stalks = new THREE.InstancedMesh(
    stalkGeometry,
    materials.cornLeaf,
    clumps.length,
  );
  stalks.castShadow = true;
  stalks.receiveShadow = true;
  const cobs = new THREE.InstancedMesh(
    geometries.sphere,
    materials.corn,
    clumps.length,
  );
  cobs.castShadow = true;
  scene.add(stalks);
  scene.add(cobs);
  clumps.forEach((clump, index) => {
    addInstance({
      mesh: stalks,
      index,
      position: [clump.x, 0.55, clump.z],
      scale: [0.16, 1.1, 0.16],
    });
    addInstance({
      mesh: cobs,
      index,
      position: [clump.x, 1.05, clump.z],
      scale: [0.24, 0.28, 0.24],
      rotationY: 0.4,
    });
  });
  return { clumps, stalks, cobs };
}

export function syncCornfield(
  view: CornfieldView,
  regrowTimers: readonly number[],
  elapsed: number,
): void {
  view.clumps.forEach((clump, index) => {
    const cut = (regrowTimers[index] ?? 0) > 0;
    const height = cut ? 0.14 : 1.1;
    const cobScale = cut ? 0 : 1;
    const sway = cut ? 0 : Math.sin(elapsed * 1.8 + clump.x * 0.7) * 0.03;
    addInstance({
      mesh: view.stalks,
      index,
      position: [clump.x, height / 2, clump.z],
      scale: [0.16, height, 0.16],
      rotationY: sway,
    });
    addInstance({
      mesh: view.cobs,
      index,
      position: [clump.x, cut ? 0.1 : 1.05, clump.z],
      scale: [
        0.24 * cobScale + 0.001,
        0.28 * cobScale + 0.001,
        0.24 * cobScale + 0.001,
      ],
      rotationY: 0.4,
    });
  });
}

export function createSilo(world: FarmWorld): SiloView {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  root.position.set(FARM_LAYOUT.silo.x, 0, FARM_LAYOUT.silo.z);
  world.scene.add(root);
  root.visible = false;

  // Banded cylinder silo with dome roof and ladder.
  addMesh(gl, {
    parent: root,
    geometry: geometries.cylinder,
    program: materials.silo,
    position: [0, 1.3, 0],
    scale: [1.3, 2.6, 1.3],
  });
  for (const y of [0.55, 1.4, 2.25]) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.cylinder,
      program: materials.siloBand,
      position: [0, y, 0],
      scale: [1.34, 0.08, 1.34],
    });
  }
  addMesh(gl, {
    parent: root,
    geometry: geometries.sphere,
    program: materials.silo,
    position: [0, 2.65, 0],
    scale: [1.38, 0.95, 1.38],
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.barnRoofDark,
      position: [-1.32, 1.32, side * 0.14],
      scale: [0.06, 2.55, 0.06],
    });
  }
  for (let index = 0; index < 6; index += 1) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.barnRoofDark,
      position: [-1.32, 0.3 + index * 0.42, 0],
      scale: [0.05, 0.05, 0.34],
    });
  }
  const cornStack: THREE.Mesh[] = [];
  for (let index = 0; index < 10; index += 1) {
    const cob = addMesh(gl, {
      parent: root,
      geometry: geometries.sphere,
      program: materials.corn,
      position: [
        -0.66 + (index % 3) * 0.13,
        0.22 + Math.floor(index / 3) * 0.16,
        0.7,
      ],
      scale: [0.11, 0.15, 0.11],
    });
    cob.visible = false;
    cornStack.push(cob);
  }
  return { root, cornStack };
}

export function syncSilo(view: SiloView, built: boolean, corn: number): void {
  view.root.visible = built;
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
    can.position.set(x, 0, z);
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
    cow.position.set(x, 0, 0.35);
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
