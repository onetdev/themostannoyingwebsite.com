import * as THREE from 'three';
import {
  COOP_HOUSE_MODEL_OFFSET,
  FARM_LAYOUT,
  QUEUE_STAND,
} from '#/game/layout/positions';
import { createZzzIndicator, type ZzzIndicator } from '#/render/actors/zzz';
import { addMesh } from '#/render/core/mesh';
import { createProgressBar, type ProgressBar } from '#/render/core/progress';
import type { FarmWorld } from '#/render/core/world';
import {
  COOP_SIGN_Y,
  createChicken,
  createCoopSign,
  createCoopYard,
  getCoopYardLayout,
} from './coop-model';
import { createWheatSheafMesh } from './corn-model';
import { createEggStack, type EggStack } from './egg-stack';
import { animateFigure, createFigureRig, type FigureRig } from './figures';

/**
 * Runtime scaffolding for the static buildings. The buildings themselves are
 * authored in `assets/source/models.blend` and mounted as GLBs; these
 * builders only create the animated/state-driven children (chickens, egg
 * stacks, progress bars, smoke, fire, zzz, sign sprite) and anchor them to
 * named nodes inside the mounted GLB.
 */
export interface Coop {
  group: THREE.Group;
  body: THREE.Group;
  chickens: THREE.Group[];
  eggStack: EggStack;
  progress: ProgressBar;
  sign: THREE.Mesh;
}

export interface BarnSmoke {
  /** Anchor group; mounted on the GLB `chimneySmoke` node. */
  anchor: THREE.Group;
  puffs: THREE.Group[];
}

export interface Kitchen {
  group: THREE.Group;
  /** Bound to the GLB `kitchenFire` mesh; empty placeholder until mounted. */
  fire: THREE.Object3D;
  smoke: BarnSmoke;
  rawStack: EggStack;
  cookedStack: EggStack;
  progress: ProgressBar;
  zzz: ZzzIndicator;
}

export interface QueueStand {
  group: THREE.Group;
  rawStack: EggStack;
  cookedStack: EggStack;
  progress: ProgressBar;
}

export interface Worker {
  group: THREE.Group;
  rig: FigureRig;
  carried: EggStack;
  scythe: THREE.Group;
  wheatStack: THREE.Mesh[];
}

export interface TrashBin {
  group: THREE.Group;
  /** Bound to the GLB `lid` node; empty placeholder until mounted. */
  lid: THREE.Object3D;
}

// Fallback anchors mirror the authored node positions in the GLB; once the
// model mounts, the runtime children are re-parented onto the real nodes.
const COOP_CRATE_OFFSET: [number, number, number] = [
  0.98 + COOP_HOUSE_MODEL_OFFSET.x,
  0.077,
  1.425 + COOP_HOUSE_MODEL_OFFSET.z,
];
const COOP_PROGRESS_OFFSET: [number, number, number] = [
  COOP_HOUSE_MODEL_OFFSET.x,
  2.287,
  COOP_HOUSE_MODEL_OFFSET.z,
];

export function createCoop(
  world: FarmWorld,
  coop: { x: number; z: number; index?: number },
): Coop {
  const { gl, scene, geometries, materials } = world;
  const group = new THREE.Group();
  group.position.set(coop.x, 0, coop.z);
  scene.add(group);

  const body = new THREE.Group();
  group.add(body);
  // The tiered GLB drives the house, while the expanded 8×6 yard fence,
  // nest boxes and trough follow the single-coop layout constants.
  createCoopYard(world, body);

  const chickens: THREE.Group[] = [];
  for (let index = 0; index < 12; index += 1) {
    chickens.push(createChicken(world, body, [0, 0]));
  }
  const sign = createCoopSign(world, body);
  const yard = getCoopYardLayout();
  sign.position.set(yard.signX, COOP_SIGN_Y, yard.signZ);
  const eggStack = createEggStack(gl, {
    parent: body,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: COOP_CRATE_OFFSET,
    maxVisible: 12,
    layout: 'crate',
  });
  const progress = createProgressBar(world, {
    parent: body,
    position: COOP_PROGRESS_OFFSET,
    width: 1.4,
    fillProgram: materials.egg,
  });
  return { group, body, chickens, eggStack, progress, sign };
}

const BARN_SMOKE_OFFSET: [number, number, number] = [0.92, 3.45, -0.95];
const BARN_RAW_STACK_OFFSET: [number, number, number] = [1.515, 1.04, 0.201];
const BARN_COOKED_STACK_OFFSET: [number, number, number] = [
  1.515, 1.04, -0.679,
];
const BARN_PROGRESS_OFFSET: [number, number, number] = [1.355, 3.76, -0.139];
const BARN_ZZZ_OFFSET: [number, number, number] = [1.605, 2.61, 0.511];

function createBarnSmoke(world: FarmWorld, parent: THREE.Group): BarnSmoke {
  const anchor = new THREE.Group();
  anchor.position.set(...BARN_SMOKE_OFFSET);
  parent.add(anchor);
  const puffs: THREE.Group[] = [];
  for (let index = 0; index < 4; index += 1) {
    const puff = new THREE.Group();
    anchor.add(puff);
    addMesh(world.gl, {
      parent: puff,
      geometry: world.geometries.sphere,
      program: world.materials.smoke,
      position: [0, 0, 0],
      scale: [0.22, 0.22, 0.22],
    });
    puffs.push(puff);
  }
  return { anchor, puffs };
}

export function createKitchen(world: FarmWorld): Kitchen {
  const { gl, scene, geometries, materials } = world;
  const group = new THREE.Group();
  group.position.set(FARM_LAYOUT.kitchen.x, 0, FARM_LAYOUT.kitchen.z);
  scene.add(group);

  // Empty placeholder until the barn GLB mounts with its authored fire mesh.
  const fire = new THREE.Group();
  fire.name = 'kitchenFire';
  fire.position.set(1.58, 1.2, 0.45);
  fire.scale.set(0.18, 0.26, 0.24);
  fire.visible = false;
  group.add(fire);

  const smoke = createBarnSmoke(world, group);
  const rawStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: BARN_RAW_STACK_OFFSET,
    maxVisible: 12,
    layout: 'crate',
  });
  const cookedStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: BARN_COOKED_STACK_OFFSET,
    maxVisible: 12,
    layout: 'crate',
  });
  const progress = createProgressBar(world, {
    parent: group,
    position: BARN_PROGRESS_OFFSET,
    width: 1.6,
    fillProgram: materials.kitchenFire,
  });
  const zzz = createZzzIndicator(world, group, BARN_ZZZ_OFFSET);
  return { group, fire, smoke, rawStack, cookedStack, progress, zzz };
}

const STAND_RAW_STACK_OFFSET: [number, number, number] = [-0.363, 0.789, -0.31];
const STAND_COOKED_STACK_OFFSET: [number, number, number] = [
  0.177, 0.789, 0.25,
];
const STAND_PROGRESS_OFFSET: [number, number, number] = [0.057, 2.259, -0.03];

export function createQueueStand(world: FarmWorld): QueueStand {
  const { gl, scene, geometries, materials } = world;
  const group = new THREE.Group();
  group.position.set(QUEUE_STAND.x, 0, QUEUE_STAND.z);
  scene.add(group);

  const rawStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: STAND_RAW_STACK_OFFSET,
    maxVisible: 12,
    layout: 'crate',
  });
  const cookedStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: STAND_COOKED_STACK_OFFSET,
    maxVisible: 12,
    layout: 'crate',
  });
  const progress = createProgressBar(world, {
    parent: group,
    position: STAND_PROGRESS_OFFSET,
    width: 1.3,
    fillProgram: materials.egg,
  });
  return { group, rawStack, cookedStack, progress };
}

export function createWorker(world: FarmWorld): Worker {
  const { gl, scene, geometries, materials } = world;
  // The worker body is the authored `worker.glb`; the runtime root stays at
  // the worker position and the placeholder rig receives the GLB limb nodes
  // once mounted.
  const root = new THREE.Group();
  root.position.set(FARM_LAYOUT.workerStart.x, 0, FARM_LAYOUT.workerStart.z);
  scene.add(root);
  const rig = createFigureRig(root);
  // Carried eggs balance in a tall stack on top of the worker's head.
  const carried = createEggStack(gl, {
    parent: root,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: [0, 1.96, 0],
    maxVisible: 12,
    layout: 'tower',
  });
  carried.items.forEach((item) => {
    item.scale.set(0.25, 0.33, 0.25);
  });
  const carriedParent = carried.parent ?? root;
  const scythe = new THREE.Group();
  scythe.position.set(0.34, -0.91, 0.12);
  scythe.rotation.z = -0.45;
  carriedParent.add(scythe);
  addMesh(gl, {
    parent: scythe,
    geometry: geometries.cylinder,
    program: materials.barnWindow,
    position: [0, 0.55, 0],
    scale: [0.06, 1.2, 0.06],
  });
  const blade = addMesh(gl, {
    parent: scythe,
    geometry: geometries.box,
    program: materials.strawHatBand,
    position: [0.3, 1.15, 0],
    scale: [0.64, 0.07, 0.12],
  });
  blade.rotation.z = 0.35;
  scythe.visible = false;
  const wheatStack: THREE.Mesh[] = [];
  for (let index = 0; index < 6; index += 1) {
    const sheaf = createWheatSheafMesh(world);
    sheaf.scale.setScalar(0.62);
    sheaf.position.set((index % 2) * 0.1 - 0.05, -0.14 + index * 0.2, 0);
    sheaf.rotation.y = index * 1.1;
    sheaf.visible = false;
    carriedParent.add(sheaf);
    wheatStack.push(sheaf);
  }
  return { group: root, rig, carried, scythe, wheatStack };
}

export function syncWorkerFigure(
  worker: Worker,
  elapsed: number,
  moving: boolean,
): void {
  const sway = moving ? Math.sin(elapsed * 9) * 0.035 : 0;
  worker.group.rotation.z = sway;
  animateFigure(worker.rig, elapsed * 9, moving, 0.55);
  worker.rig.head.position.y =
    1.52 + (moving ? Math.sin(elapsed * 18) * 0.012 : 0);
}

const TRASH_LID_OFFSET: [number, number, number] = [0.18, 1.08, 0];
const TRASH_LID_TILT = 0.28;

export function createTrashBin(world: FarmWorld): TrashBin {
  const scene = world.scene;
  const group = new THREE.Group();
  group.position.set(FARM_LAYOUT.trash.x, 0, FARM_LAYOUT.trash.z);
  scene.add(group);

  // Empty placeholder; the GLB `lid` node is bound once the bin mounts.
  const lid = new THREE.Group();
  lid.name = 'lid';
  lid.position.set(...TRASH_LID_OFFSET);
  lid.rotation.z = TRASH_LID_TILT;
  group.add(lid);
  return { group, lid };
}
