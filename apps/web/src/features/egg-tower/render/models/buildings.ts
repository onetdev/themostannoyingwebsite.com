import * as THREE from 'three';
import { FARM_LAYOUT, QUEUE_STAND } from '../../game';
import { createZzzIndicator, type ZzzIndicator } from '../actors/zzz';
import { addMesh } from '../core/mesh';
import { createProgressBar, type ProgressBar } from '../core/progress';
import type { FarmWorld } from '../core/world';
import { buildCoopYard } from './coop-model';
import { createCornCobMesh } from './corn-model';
import { createEggCrate } from './egg-crate';
import { createEggStack, type EggStack } from './egg-stack';
import { animateFigure, createFigure, type FigureRig } from './figures';

export interface Coop {
  group: THREE.Group;
  body: THREE.Group;
  chickens: THREE.Group[];
  modelTiers: THREE.Group[];
  eggStack: EggStack;
  progress: ProgressBar;
}

export interface Kitchen {
  group: THREE.Group;
  fire: THREE.Mesh;
  smoke: THREE.Group[];
  rawStack: EggStack;
  cookedStack: EggStack;
  progress: ProgressBar;
  zzz: ZzzIndicator;
  modelTiers: THREE.Group[];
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
  cornStack: THREE.Mesh[];
}

export interface TrashBin {
  group: THREE.Group;
  lid: THREE.Group;
}

export function createCoop(
  world: FarmWorld,
  coop: { x: number; z: number; index: number },
): Coop {
  const { gl, scene, geometries, materials } = world;
  const group = new THREE.Group();
  group.position.set(coop.x, 0, coop.z);
  scene.add(group);

  const body = new THREE.Group();
  group.add(body);
  const { chickens, tiers: modelTiers } = buildCoopYard(
    world,
    body,
    coop.index + 1,
    8,
  );
  const cratePosition: [number, number, number] = [0.98, 0.04, 1.46];
  createEggCrate(world, body, cratePosition);
  const eggStack = createEggStack(gl, {
    parent: body,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: cratePosition,
    maxVisible: 12,
    layout: 'crate',
  });
  const progress = createProgressBar(world, {
    parent: body,
    position: [0, 2.25, 0],
    width: 1.4,
    fillProgram: materials.egg,
  });
  return { group, body, chickens, modelTiers, eggStack, progress };
}

function addBarnRoof(world: FarmWorld, group: THREE.Group) {
  const { gl, geometries, materials } = world;
  // Gable roof with its ridge running east-west so the red gable faces the
  // camera (south) and the grey slopes flank the north and south eaves.
  const ridgeY = 3.11;
  // The gable ridge runs north-south; the red gable triangles face south
  // (toward the follow camera) and north, with grey roof slopes on the sides.
  addMesh(gl, {
    parent: group,
    geometry: geometries.gable,
    program: materials.barnRoof,
    position: [-0.3, 1.99, 0],
    scale: [3.42, 1.12, 3.14],
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: group,
      geometry: geometries.gable,
      program: materials.barn,
      position: [-0.3, 2.0, side * 1.3],
      scale: [3.1, 1.06, 0.14],
    });
  }
  // White bargeboards along the front gable slopes and side eave trim.
  for (const side of [-1, 1]) {
    const board = addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.barnTrim,
      position: [-0.3 + side * 0.85, 2.53, 1.6],
      scale: [2.04, 0.09, 0.09],
    });
    board.rotation.z = -side * 0.555;
    addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.barnTrim,
      position: [-0.3, 1.99, side * 1.58],
      scale: [3.34, 0.13, 0.1],
    });
  }
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnRoofDark,
    position: [-0.3, ridgeY + 0.02, 0],
    scale: [3.42, 0.08, 0.14],
  });

  // Cupola with tiny windows and a rooster weathervane.
  const cupolaY = ridgeY + 0.22;
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barn,
    position: [-0.3, cupolaY, 0],
    scale: [0.56, 0.4, 0.56],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.pyramid,
    program: materials.barnRoofDark,
    position: [-0.3, cupolaY + 0.4, 0],
    scale: [0.78, 0.36, 0.78],
    rotationY: Math.PI / 4,
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.barnWindow,
      position: [-0.3 + side * 0.285, cupolaY + 0.01, 0],
      scale: [0.03, 0.18, 0.22],
    });
    addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.barnWindow,
      position: [-0.3, cupolaY + 0.01, side * 0.285],
      scale: [0.22, 0.18, 0.03],
    });
  }
  addMesh(gl, {
    parent: group,
    geometry: geometries.cylinder,
    program: materials.barnWindow,
    position: [-0.3, cupolaY + 0.95, 0],
    scale: [0.04, 0.5, 0.04],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnWindow,
    position: [-0.3, cupolaY + 1.08, 0],
    scale: [0.42, 0.05, 0.05],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnWindow,
    position: [-0.14, cupolaY + 1.16, 0],
    scale: [0.24, 0.14, 0.06],
  });
}

function addBarnFront(world: FarmWorld, group: THREE.Group) {
  const { gl, geometries, materials } = world;
  // Double barn doors with white X bracing on the south wall.
  for (const side of [-1, 1]) {
    const x = -0.3 + side * 0.48;
    addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.barnDark,
      position: [x, 0.92, 1.32],
      scale: [0.9, 1.72, 0.06],
    });
    addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.barnTrim,
      position: [x, 0.92, 1.36],
      scale: [0.08, 1.75, 0.04],
    });
    for (const lean of [-1, 1]) {
      const brace = addMesh(gl, {
        parent: group,
        geometry: geometries.box,
        program: materials.barnTrim,
        position: [x, 0.92, 1.37],
        scale: [0.09, 1.55, 0.04],
      });
      brace.rotation.z = lean * 0.55;
    }
    addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.barnTrim,
      position: [x, 0.92, 1.36],
      scale: [0.84, 0.09, 0.04],
    });
  }
  // Loft door on the red front gable with white trim.
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnDark,
    position: [-0.3, 2.5, 1.33],
    scale: [0.42, 0.5, 0.06],
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.barnTrim,
      position: [-0.3 + side * 0.24, 2.5, 1.38],
      scale: [0.06, 0.54, 0.04],
    });
  }
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnTrim,
    position: [-0.3, 2.76, 1.38],
    scale: [0.54, 0.06, 0.04],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnTrim,
    position: [-0.3, 2.5, 1.38],
    scale: [0.52, 0.05, 0.04],
  });
  const hayStack: Array<[number, number, number]> = [
    [-1.35, 0.26, 1.75],
    [-0.68, 0.26, 1.78],
    [-1.02, 0.78, 1.74],
  ];
  hayStack.forEach(([x, y, z], index) => {
    addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: index === 2 ? materials.hayDark : materials.hay,
      position: [x, y, z],
      scale: [0.62, 0.5, 0.52],
      rotationY: index * 0.22,
    });
  });
  // Wooden barrel beside the door.
  addMesh(gl, {
    parent: group,
    geometry: geometries.cylinder,
    program: materials.barrel,
    position: [0.38, 0.34, 1.72],
    scale: [0.42, 0.68, 0.42],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.cylinder,
    program: materials.fenceDark,
    position: [0.38, 0.52, 1.72],
    scale: [0.45, 0.07, 0.45],
  });
}

function addBarnWindow(world: FarmWorld, group: THREE.Group) {
  const { gl, geometries, materials } = world;
  // Serving window facing the yard on the east wall.
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnTrim,
    position: [1.22, 1.38, 0.1],
    scale: [0.08, 1.04, 1.46],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnWindow,
    position: [1.25, 1.38, 0.1],
    scale: [0.06, 0.86, 1.28],
  });
  // Counter shelf under the window, wide enough for two egg crates.
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.fence,
    position: [1.52, 0.88, 0.1],
    scale: [0.82, 0.1, 1.62],
  });
  // Striped awning tilted outward above the window.
  for (let index = 0; index < 6; index += 1) {
    const strip = addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program:
        index % 2 === 0 ? materials.marketAwningA : materials.marketAwningB,
      position: [1.46, 1.98, -0.55 + index * 0.26],
      scale: [0.66, 0.07, 0.26],
    });
    strip.rotation.z = -0.32;
  }
}

function addChimney(world: FarmWorld, group: THREE.Group): THREE.Group[] {
  const { gl, geometries, materials } = world;
  addMesh(gl, {
    parent: group,
    geometry: geometries.cylinder,
    program: materials.barnTrim,
    position: [0.62, 2.95, -0.95],
    scale: [0.26, 0.9, 0.26],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.cylinder,
    program: materials.barnRoofDark,
    position: [0.62, 3.42, -0.95],
    scale: [0.32, 0.12, 0.32],
  });
  const smoke: THREE.Group[] = [];
  for (let index = 0; index < 4; index += 1) {
    const puff = new THREE.Group();
    puff.userData.eggTowerDynamic = true;
    puff.userData.eggTowerKeep = true;
    puff.userData.eggTowerGlbExclude = true;
    group.add(puff);
    addMesh(gl, {
      parent: puff,
      geometry: geometries.sphere,
      program: materials.smoke,
      position: [0, 0, 0],
      scale: [0.22, 0.22, 0.22],
    });
    smoke.push(puff);
  }
  return smoke;
}

function addBarnTierTwo(world: FarmWorld, group: THREE.Group): void {
  const { gl, geometries, materials } = world;
  // Lean-to side wing with its own roof and loft window.
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barn,
    position: [-2.32, 0.7, 0.15],
    scale: [1.05, 1.4, 1.5],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.gable,
    program: materials.barnRoof,
    position: [-2.32, 1.4, 0.15],
    scale: [1.12, 0.62, 1.54],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnTrim,
    position: [-2.32, 0.78, 0.92],
    scale: [0.82, 0.92, 0.08],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnWindow,
    position: [-2.32, 0.86, 0.95],
    scale: [0.36, 0.36, 0.05],
  });
  // Extra hay bales by the side wall.
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.hay,
    position: [-3.18, 0.26, 1.1],
    scale: [0.52, 0.48, 0.46],
    rotationY: 0.2,
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.hayDark,
    position: [-3.18, 0.72, 1.1],
    scale: [0.46, 0.44, 0.4],
    rotationY: -0.15,
  });
}

function addBarnTierThree(world: FarmWorld, group: THREE.Group): void {
  const { gl, geometries, materials } = world;
  // Grander cupola finial, trim bands, front portico posts and a pennant.
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnTrim,
    position: [-0.3, 1.72, 1.36],
    scale: [3.12, 0.12, 0.08],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnTrim,
    position: [-0.3, 0.3, 1.36],
    scale: [3.12, 0.1, 0.08],
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.barnTrim,
      position: [-0.3 + side * 1.45, 0.55, 1.85],
      scale: [0.12, 1.1, 0.12],
    });
  }
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnRoofDark,
    position: [-0.3, 1.14, 1.82],
    scale: [3.0, 0.1, 0.62],
  });
  // Gold weathervane and decorative trim bands on the front gable.
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.star,
    position: [-0.3, 3.95, 0],
    scale: [0.34, 0.34, 0.05],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.barnTrim,
    position: [-0.3, 3.68, 0],
    scale: [0.05, 0.5, 0.05],
  });
}

export function createKitchen(world: FarmWorld): Kitchen {
  const { gl, scene, geometries, materials } = world;
  const group = new THREE.Group();
  group.position.set(FARM_LAYOUT.kitchen.x, 0, FARM_LAYOUT.kitchen.z);
  scene.add(group);

  // The barn model was authored slightly west of its origin; center it inside
  // the 4×3 tile footprint while dynamic props stay on the footprint axes.
  const content = new THREE.Group();
  content.position.set(0.3, 0, 0);
  group.add(content);

  const tierOne = new THREE.Group();
  content.add(tierOne);
  // Classic red barn body with pitched roof, gables, doors and kitchen window.
  addMesh(gl, {
    parent: tierOne,
    geometry: geometries.box,
    program: materials.barn,
    position: [-0.3, 1.0, 0],
    scale: [3.0, 2.0, 2.6],
  });
  // Vertical corner trim boards.
  for (const x of [-1.82, 1.22]) {
    for (const z of [-1.32, 1.32]) {
      addMesh(gl, {
        parent: tierOne,
        geometry: geometries.box,
        program: materials.barnTrim,
        position: [x, 1.0, z],
        scale: [0.12, 2.02, 0.12],
      });
    }
  }
  addBarnRoof(world, tierOne);
  addBarnFront(world, tierOne);
  addBarnWindow(world, tierOne);

  const tierTwo = new THREE.Group();
  content.add(tierTwo);
  tierTwo.visible = false;
  addBarnTierTwo(world, tierTwo);

  const tierThree = new THREE.Group();
  content.add(tierThree);
  tierThree.visible = false;
  addBarnTierThree(world, tierThree);

  const smoke = addChimney(world, content);

  const fire = addMesh(gl, {
    parent: group,
    geometry: geometries.sphere,
    program: materials.kitchenFire,
    position: [1.58, 1.2, 0.45],
    scale: [0.18, 0.26, 0.24],
  });
  fire.userData.eggTowerDynamic = true;
  fire.userData.eggTowerKeep = true;
  fire.name = 'kitchenFire';
  const rawCratePosition: [number, number, number] = [1.76, 0.93, 0.44];
  const cookedCratePosition: [number, number, number] = [1.76, 0.93, -0.44];
  createEggCrate(world, group, rawCratePosition);
  createEggCrate(world, group, cookedCratePosition);
  const rawStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: rawCratePosition,
    maxVisible: 12,
    layout: 'crate',
  });
  const cookedStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: cookedCratePosition,
    maxVisible: 12,
    layout: 'crate',
  });
  const progress = createProgressBar(world, {
    parent: group,
    position: [1.6, 3.65, 0.1],
    width: 1.6,
    fillProgram: materials.kitchenFire,
  });
  const zzz = createZzzIndicator(world, group, [1.85, 2.5, 0.75]);
  return {
    group,
    fire,
    smoke,
    rawStack,
    cookedStack,
    progress,
    zzz,
    modelTiers: [tierOne, tierTwo, tierThree],
  };
}

function addStandSign(world: FarmWorld, group: THREE.Group): void {
  const { gl, geometries, materials } = world;
  const board = new THREE.Group();
  board.position.set(1.04, 0, 0.55);
  board.rotation.y = -0.32;
  group.add(board);

  addMesh(gl, {
    parent: board,
    geometry: geometries.box,
    program: materials.chalkboard,
    position: [0, 0.56, 0],
    scale: [0.46, 0.62, 0.05],
  });
  addMesh(gl, {
    parent: board,
    geometry: geometries.box,
    program: materials.coopPlankDark,
    position: [0, 0.56, -0.01],
    scale: [0.54, 0.7, 0.04],
  });
  for (const side of [-1, 1]) {
    const leg = addMesh(gl, {
      parent: board,
      geometry: geometries.box,
      program: materials.coopPlankDark,
      position: [side * 0.2, 0.24, 0.05],
      scale: [0.05, 0.5, 0.05],
    });
    leg.rotation.x = -0.22;
  }
  // Chalk "EGGS" heading and two short price lines.
  addMesh(gl, {
    parent: board,
    geometry: geometries.box,
    program: materials.chalk,
    position: [0, 0.78, 0.03],
    scale: [0.26, 0.05, 0.02],
  });
  for (const [y, width] of [
    [0.66, 0.3],
    [0.56, 0.34],
    [0.46, 0.24],
  ] as const) {
    addMesh(gl, {
      parent: board,
      geometry: geometries.box,
      program: materials.chalk,
      position: [-0.06 + (0.26 - width) / 2, y, 0.03],
      scale: [width, 0.03, 0.02],
    });
  }
}

interface StandCrateSpec {
  group: THREE.Group;
  x: number;
  z: number;
  cooked: boolean;
}

function addStandCrateStack(world: FarmWorld, spec: StandCrateSpec): void {
  const { gl, geometries, materials } = world;
  const { group, x, z, cooked } = spec;
  createEggCrate(world, group, [x, 0.02, z]);
  for (const dx of [-0.13, 0.13]) {
    for (const dz of [-0.13, 0.13]) {
      addMesh(gl, {
        parent: group,
        geometry: geometries.sphere,
        program: cooked ? materials.cookedEgg : materials.egg,
        position: [x + dx, 0.26, z + dz],
        scale: [0.26, 0.34, 0.26],
      });
    }
  }
  addMesh(gl, {
    parent: group,
    geometry: geometries.sphere,
    program: cooked ? materials.cookedEgg : materials.egg,
    position: [x, 0.52, z],
    scale: [0.26, 0.34, 0.26],
  });
}

export function createQueueStand(world: FarmWorld): QueueStand {
  const { gl, scene, geometries, materials } = world;
  const group = new THREE.Group();
  group.position.set(QUEUE_STAND.x, 0, QUEUE_STAND.z);
  scene.add(group);

  // Timber counter base with plank slats and a pale counter top.
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.marketCounter,
    position: [0, 0.35, 0],
    scale: [1.5, 0.7, 0.84],
  });
  for (let index = 0; index < 5; index += 1) {
    addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.coopPlankDark,
      position: [-0.6 + index * 0.3, 0.35, 0.43],
      scale: [0.05, 0.66, 0.03],
    });
  }
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.fence,
    position: [0, 0.73, 0],
    scale: [1.72, 0.09, 1.02],
  });

  // Four posts carrying a cream-and-tan striped awning.
  for (const x of [-0.72, 0.72]) {
    for (const z of [-0.4, 0.4]) {
      addMesh(gl, {
        parent: group,
        geometry: geometries.box,
        program: materials.coopPlankDark,
        position: [x, 1.36, z],
        scale: [0.1, 1.3, 0.1],
      });
    }
  }
  for (let index = 0; index < 6; index += 1) {
    const strip = addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: index % 2 === 0 ? materials.awningCream : materials.awningTan,
      position: [-0.75 + index * 0.3, 2.06, 0.05],
      scale: [0.3, 0.07, 1.25],
    });
    strip.rotation.x = 0.14;
    // Scalloped valance along the front edge.
    addMesh(gl, {
      parent: group,
      geometry: geometries.sphere,
      program: index % 2 === 0 ? materials.awningCream : materials.awningTan,
      position: [-0.75 + index * 0.3, 1.96, 0.64],
      scale: [0.26, 0.18, 0.08],
    });
  }
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.coopPlankDark,
    position: [0, 2.1, 0.05],
    scale: [1.9, 0.06, 0.08],
  });

  // Egg crates: two stacked by the counter and two display stacks on top.
  addStandCrateStack(world, { group, x: -1.08, z: 0.42, cooked: false });
  addStandCrateStack(world, { group, x: -1.02, z: -0.25, cooked: true });
  addStandCrateStack(world, { group, x: 0.58, z: 0.38, cooked: false });
  addStandCrateStack(world, { group, x: 0.56, z: -0.36, cooked: true });

  // Bowls of eggs on the counter for the shopkeeper.
  for (const [x, z] of [
    [-0.24, 0.24],
    [0.2, -0.2],
  ] as const) {
    addMesh(gl, {
      parent: group,
      geometry: geometries.cylinder,
      program: materials.fence,
      position: [x, 0.8, z],
      scale: [0.28, 0.08, 0.28],
    });
    addMesh(gl, {
      parent: group,
      geometry: geometries.sphere,
      program: materials.egg,
      position: [x - 0.05, 0.88, z],
      scale: [0.16, 0.2, 0.16],
    });
    addMesh(gl, {
      parent: group,
      geometry: geometries.sphere,
      program: materials.cookedEgg,
      position: [x + 0.07, 0.88, z + 0.04],
      scale: [0.15, 0.19, 0.15],
    });
  }
  // Hanging price board leaning beside the stand.
  addStandSign(world, group);

  const rawStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: [-0.42, 0.78, -0.28],
    maxVisible: 12,
    layout: 'crate',
  });
  const cookedStack = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: [0.12, 0.78, 0.28],
    maxVisible: 12,
    layout: 'crate',
  });
  const progress = createProgressBar(world, {
    parent: group,
    position: [0, 2.25, 0],
    width: 1.3,
    fillProgram: materials.egg,
  });
  return { group, rawStack, cookedStack, progress };
}

export function createWorker(world: FarmWorld): Worker {
  const { gl, scene, geometries, materials } = world;
  const rig = createFigure(world, {
    shirt: materials.workerShirt,
    pants: materials.workerOveralls,
    skin: materials.workerHead,
    hair: materials.workerHair,
    hat: 'straw',
    hatColor: materials.strawHat,
    apron: materials.workerOveralls,
  });
  rig.root.position.set(
    FARM_LAYOUT.workerStart.x,
    0,
    FARM_LAYOUT.workerStart.z,
  );
  rig.root.parent?.remove(rig.root);
  scene.add(rig.root);
  // Carried eggs balance in a tall stack on top of the worker's head.
  const carried = createEggStack(gl, {
    parent: rig.root,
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
  const carriedParent = carried.parent ?? rig.root;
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
  const cornStack: THREE.Mesh[] = [];
  for (let index = 0; index < 6; index += 1) {
    const cob = createCornCobMesh(world);
    cob.scale.setScalar(0.62);
    cob.position.set((index % 2) * 0.1 - 0.05, -0.14 + index * 0.2, 0);
    cob.rotation.y = index * 1.1;
    cob.visible = false;
    carriedParent.add(cob);
    cornStack.push(cob);
  }
  return { group: rig.root, rig, carried, scythe, cornStack };
}

export function syncWorkerFigure(
  worker: Worker,
  elapsed: number,
  moving: boolean,
): void {
  const sway = moving ? Math.sin(elapsed * 9) * 0.035 : 0;
  worker.rig.root.rotation.z = sway;
  animateFigure(worker.rig, elapsed * 9, moving, 0.55);
  worker.rig.head.position.y =
    1.52 + (moving ? Math.sin(elapsed * 18) * 0.012 : 0);
}

export function createTrashBin(world: FarmWorld): TrashBin {
  const { gl, scene, geometries, materials } = world;
  const group = new THREE.Group();
  group.position.set(FARM_LAYOUT.trash.x, 0, FARM_LAYOUT.trash.z);
  scene.add(group);

  // A squat metal bin with a rim and a slightly tilted lid.
  addMesh(gl, {
    parent: group,
    geometry: geometries.cylinder,
    program: materials.trashBin,
    position: [0, 0.48, 0],
    scale: [0.8, 0.96, 0.8],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.cylinder,
    program: materials.trashBinDark,
    position: [0, 0.08, 0],
    scale: [0.86, 0.12, 0.86],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.cylinder,
    program: materials.trashBinRim,
    position: [0, 0.98, 0],
    scale: [0.88, 0.1, 0.88],
  });
  const lid = new THREE.Group();
  lid.name = 'lid';
  lid.position.set(0.18, 1.08, 0);
  lid.rotation.z = 0.28;
  lid.userData.eggTowerDynamic = true;
  lid.userData.eggTowerKeep = true;
  group.add(lid);
  addMesh(gl, {
    parent: lid,
    geometry: geometries.cylinder,
    program: materials.trashBinDark,
    position: [-0.18, 0, 0],
    scale: [0.84, 0.08, 0.84],
  });
  addMesh(gl, {
    parent: lid,
    geometry: geometries.box,
    program: materials.trashBinRim,
    position: [-0.18, 0.09, 0],
    scale: [0.16, 0.08, 0.34],
  });
  // Vertical ribs around the bin.
  for (const angle of [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2]) {
    addMesh(gl, {
      parent: group,
      geometry: geometries.box,
      program: materials.trashBinDark,
      position: [Math.cos(angle) * 0.38, 0.5, Math.sin(angle) * 0.38],
      scale: [0.07, 0.82, 0.07],
      rotationY: angle,
    });
  }
  return { group, lid };
}
