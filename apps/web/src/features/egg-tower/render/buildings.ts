import { type Mesh, Transform } from 'ogl';
import { FARM_LAYOUT, QUEUE_STAND } from '../game';
import { createEggStack, type EggStack } from './egg-stack';
import { addMesh } from './mesh';
import { createProgressBar, type ProgressBar } from './progress';
import type { FarmWorld } from './world';
import { createZzzIndicator, type ZzzIndicator } from './zzz';

export interface Coop {
  group: Transform;
  chickens: Transform[];
  eggStack: EggStack;
  progress: ProgressBar;
}

export interface Kitchen {
  group: Transform;
  fire: Mesh;
  rawStack: EggStack;
  cookedStack: EggStack;
  progress: ProgressBar;
  zzz: ZzzIndicator;
}

export interface Market {
  group: Transform;
  eggStack: EggStack;
}

export interface QueueStand {
  group: Transform;
  rawStack: EggStack;
  cookedStack: EggStack;
  progress: ProgressBar;
}

export interface Worker {
  group: Transform;
  carried: EggStack;
}

function populateCoopChickens(world: FarmWorld, group: Transform): Transform[] {
  const { gl, geometries, materials } = world;
  const chickens: Transform[] = [];
  for (const offsetX of [-0.4, 0.4, 0]) {
    const bird = new Transform();
    bird.position.set(offsetX, 1.66, 0.05);
    bird.setParent(group);
    addMesh(gl, {
      parent: bird,
      geometry: geometries.sphere,
      program: materials.chicken,
      position: [0, 0.12, 0],
      scale: [0.45, 0.5, 0.4],
    });
    addMesh(gl, {
      parent: bird,
      geometry: geometries.sphere,
      program: materials.chicken,
      position: [0, 0.35, 0.16],
      scale: [0.28, 0.28, 0.28],
    });
    addMesh(gl, {
      parent: bird,
      geometry: geometries.box,
      program: materials.chickenBeak,
      position: [0, 0.32, 0.32],
      scale: [0.12, 0.1, 0.16],
    });
    addMesh(gl, {
      parent: bird,
      geometry: geometries.box,
      program: materials.chickenComb,
      position: [0, 0.52, 0.16],
      scale: [0.1, 0.12, 0.13],
    });
    chickens.push(bird);
  }
  return chickens;
}

export function createCoop(
  world: FarmWorld,
  coop: { x: number; z: number },
): Coop {
  const { gl, scene, geometries, materials } = world;
  const group = new Transform();
  group.position.set(coop.x, 0, coop.z);
  group.setParent(scene);

  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.coopWall,
    position: [0, 0.55, 0],
    scale: [1.9, 1.1, 1.7],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.coopRoof,
    position: [0, 1.25, 0],
    scale: [2.2, 0.32, 2],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.path,
    position: [0, 0.35, 0.88],
    scale: [0.7, 0.7, 0.05],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.fence,
    position: [0, 0.02, 1.15],
    scale: [1.7, 0.08, 0.5],
  });

  const chickens = populateCoopChickens(world, group);
  const eggStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    offset: [0, 0.12, 1.25],
    maxVisible: 6,
  });
  const progress = createProgressBar(world, {
    parent: group,
    position: [0, 2.15, 0],
    width: 1.4,
    fillProgram: materials.egg,
  });
  return { group, chickens, eggStack, progress };
}

export function createKitchen(world: FarmWorld): Kitchen {
  const { gl, scene, geometries, materials } = world;
  const group = new Transform();
  group.position.set(FARM_LAYOUT.kitchen.x, 0, FARM_LAYOUT.kitchen.z);
  group.setParent(scene);

  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.kitchen,
    position: [0, 0.8, 0],
    scale: [2.6, 1.6, 2],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.kitchenRoof,
    position: [0, 1.75, -0.15],
    scale: [2.9, 0.3, 2.2],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.fence,
    position: [0, 1.6, 1],
    scale: [0.35, 1.3, 0.35],
  });
  const fire = addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.kitchenFire,
    position: [0, 1.95, 0.5],
    scale: [0.5, 0.4, 0.5],
  });
  const rawStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    offset: [-0.4, 0.2, 1.2],
    maxVisible: 6,
  });
  const cookedStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    offset: [0.5, 0.2, 1.2],
    maxVisible: 6,
  });
  const progress = createProgressBar(world, {
    parent: group,
    position: [0, 2.35, 0],
    width: 1.6,
    fillProgram: materials.kitchenFire,
  });
  const zzz = createZzzIndicator(world, group, [1.15, 2.45, 0.1]);
  return { group, fire, rawStack, cookedStack, progress, zzz };
}

export function createMarket(world: FarmWorld): Market {
  const { gl, scene, geometries, materials } = world;
  const group = new Transform();
  group.position.set(FARM_LAYOUT.market.x, 0, FARM_LAYOUT.market.z);
  group.setParent(scene);

  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.marketCounter,
    position: [0, 0.55, 0],
    scale: [3.2, 1.1, 0.9],
  });
  for (const x of [-1.55, 1.55]) {
    addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.fence,
      position: [x, 1.3, 0.3],
      scale: [0.16, 1.4, 0.16],
    });
  }
  for (let i = 0; i < 6; i += 1) {
    addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: i % 2 === 0 ? materials.marketAwningA : materials.marketAwningB,
      position: [-1.25 + i * 0.5, 2.05, 0.3],
      scale: [0.5, 0.08, 1.1],
    });
  }
  const eggStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    offset: [0, 1.12, 0],
    maxVisible: 8,
  });

  return { group, eggStack };
}

export function createQueueStand(world: FarmWorld): QueueStand {
  const { gl, scene, geometries, materials } = world;
  const group = new Transform();
  group.position.set(QUEUE_STAND.x, 0, QUEUE_STAND.z);
  group.setParent(scene);

  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.marketCounter,
    position: [0, 0.35, 0],
    scale: [1.3, 0.7, 0.9],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.path,
    position: [0, 0.72, 0],
    scale: [1.45, 0.08, 1.05],
  });
  const rawStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    offset: [-0.28, 0.76, 0],
    maxVisible: 8,
  });
  const cookedStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    offset: [0.28, 0.76, 0],
    maxVisible: 8,
  });
  const progress = createProgressBar(world, {
    parent: group,
    position: [0, 1.85, 0],
    width: 1.2,
    fillProgram: materials.egg,
  });
  return { group, rawStack, cookedStack, progress };
}

export function createWorker(world: FarmWorld): Worker {
  const { gl, scene, geometries, materials } = world;
  const group = new Transform();
  group.position.set(FARM_LAYOUT.workerStart.x, 0, FARM_LAYOUT.workerStart.z);
  group.setParent(scene);

  addMesh(gl, {
    parent: group,
    geometry: geometries.cylinder,
    program: materials.worker,
    position: [0, 0.55, 0],
    scale: [0.62, 1.1, 0.62],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.sphere,
    program: materials.workerHead,
    position: [0, 1.3, 0],
    scale: [0.5, 0.5, 0.5],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.basket,
    position: [0, 0.78, 0.4],
    scale: [0.8, 0.4, 0.6],
  });
  const carried = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    offset: [0, 0.85, 0.4],
    maxVisible: 8,
  });
  return { group, carried };
}
