import * as THREE from 'three';
import { COOP_YARD_ROAM, COOP_YARD_X, COOP_YARD_Z } from '../../game';
import { BILLBOARD_PITCH } from '../core/camera';
import {
  createLabelCanvas,
  createSpriteMesh,
  drawPill,
} from '../core/draw-sprite';
import { addMesh } from '../core/mesh';
import { createCanvasSprite, refreshCanvasSprite } from '../core/textures';
import type { FarmWorld } from '../core/world';

export const COOP_CHICKEN_Y = 0.06;
export { COOP_YARD_ROAM };

// Fenced free-walk yard is wider than the coop house; the house stays the
// original small model tucked into the back of the larger yard.
const YARD_X = COOP_YARD_X;
const YARD_Z = COOP_YARD_Z;
const FENCE_HEIGHT = 0.48;

function addFenceRun(
  world: FarmWorld,
  parent: THREE.Group,
  options: {
    axis: 'x' | 'z';
    fixed: number;
    from: number;
    to: number;
  },
): void {
  const { gl, geometries, materials } = world;
  const { axis, fixed, from, to } = options;
  const length = to - from;
  if (length <= 0.05) {
    return;
  }
  const center = (from + to) / 2;
  for (const y of [0.42, 0.2]) {
    addMesh(gl, {
      parent,
      geometry: geometries.box,
      program: materials.coopPlankDark,
      position: axis === 'x' ? [center, y, fixed] : [fixed, y, center],
      scale: axis === 'x' ? [length, 0.055, 0.055] : [0.055, 0.055, length],
    });
  }
  const barCount = Math.max(1, Math.floor(length / 0.24));
  for (let index = 0; index <= barCount; index += 1) {
    const at = from + (length * index) / barCount;
    addMesh(gl, {
      parent,
      geometry: geometries.box,
      program: materials.meshWire,
      position: axis === 'x' ? [at, 0.26, fixed] : [fixed, 0.26, at],
      scale: [0.022, 0.3, 0.022],
    });
  }
}

function addYardFence(world: FarmWorld, parent: THREE.Group): void {
  const { gl, geometries, materials } = world;
  addFenceRun(world, parent, {
    axis: 'x',
    fixed: -YARD_Z,
    from: -YARD_X,
    to: YARD_X,
  });
  addFenceRun(world, parent, {
    axis: 'z',
    fixed: -YARD_X,
    from: -YARD_Z,
    to: YARD_Z,
  });
  addFenceRun(world, parent, {
    axis: 'z',
    fixed: YARD_X,
    from: -YARD_Z,
    to: YARD_Z,
  });
  // Front fence leaves a gate opening in front of the coop ramp.
  addFenceRun(world, parent, {
    axis: 'x',
    fixed: YARD_Z,
    from: -YARD_X,
    to: -0.68,
  });
  addFenceRun(world, parent, {
    axis: 'x',
    fixed: YARD_Z,
    from: 0.2,
    to: YARD_X,
  });

  const posts: Array<[number, number]> = [
    [-YARD_X, -YARD_Z],
    [YARD_X, -YARD_Z],
    [-YARD_X, YARD_Z],
    [YARD_X, YARD_Z],
    [-0.68, YARD_Z],
    [0.2, YARD_Z],
    [0, -YARD_Z],
    [-YARD_X, 0],
    [YARD_X, 0],
  ];
  for (const [x, z] of posts) {
    addMesh(gl, {
      parent,
      geometry: geometries.box,
      program: materials.coopPlankDark,
      position: [x, FENCE_HEIGHT / 2, z],
      scale: [0.11, FENCE_HEIGHT, 0.11],
    });
  }
}

function addCoopHouse(world: FarmWorld, parent: THREE.Group): void {
  const { gl, geometries, materials } = world;
  const cx = -0.24;
  const cz = -0.38;
  const floorY = 0.34;

  // Stilt legs and floor slab lift the wooden house off the yard ground.
  for (const dx of [-0.54, 0.54]) {
    for (const dz of [-0.42, 0.42]) {
      addMesh(gl, {
        parent,
        geometry: geometries.box,
        program: materials.coopStilt,
        position: [cx + dx, floorY / 2, cz + dz],
        scale: [0.1, floorY, 0.1],
      });
    }
  }
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.coopPlankDark,
    position: [cx, floorY - 0.01, cz],
    scale: [1.46, 0.07, 1.16],
  });
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.coopPlank,
    position: [cx, 0.7, cz],
    scale: [1.34, 0.72, 1.06],
  });
  // Plank trim boards on the front face.
  for (const dx of [-0.66, 0.66]) {
    addMesh(gl, {
      parent,
      geometry: geometries.box,
      program: materials.coopPlankDark,
      position: [cx + dx, 0.7, cz + 0.54],
      scale: [0.07, 0.74, 0.05],
    });
  }

  // Pitched wooden roof: ridge runs east-west so the gable ends face sideways.
  addMesh(gl, {
    parent,
    geometry: geometries.gable,
    program: materials.coopRoofWood,
    position: [cx, 1.06, cz],
    scale: [1.28, 0.66, 1.72],
    rotationY: Math.PI / 2,
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent,
      geometry: geometries.gable,
      program: materials.coopPlank,
      position: [cx + side * 0.66, 1.06, cz],
      scale: [1.04, 0.61, 0.05],
      rotationY: Math.PI / 2,
    });
  }
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.coopRoofDark,
    position: [cx, 1.72, cz],
    scale: [1.74, 0.07, 0.1],
  });

  // Door opening, swung-open hatch and a small white-trimmed window.
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.barnWindow,
    position: [cx, 0.66, cz + 0.54],
    scale: [0.38, 0.52, 0.04],
  });
  const hatch = addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.coopPlankDark,
    position: [cx - 0.28, 0.7, cz + 0.61],
    scale: [0.34, 0.48, 0.04],
  });
  hatch.rotation.y = 0.9;
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.barnTrim,
    position: [cx + 0.4, 0.8, cz + 0.54],
    scale: [0.32, 0.32, 0.04],
  });
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.barnWindow,
    position: [cx + 0.4, 0.8, cz + 0.56],
    scale: [0.22, 0.22, 0.03],
  });
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.barnTrim,
    position: [cx + 0.4, 0.8, cz + 0.57],
    scale: [0.05, 0.23, 0.03],
  });

  // Wooden ramp from the doorway down into the yard.
  const ramp = addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.path,
    position: [cx, 0.19, cz + 0.95],
    scale: [0.46, 0.06, 0.9],
  });
  ramp.rotation.x = 0.46;
  for (let index = 0; index < 3; index += 1) {
    const slat = addMesh(gl, {
      parent,
      geometry: geometries.box,
      program: materials.coopPlankDark,
      position: [cx, 0.25 - index * 0.11, cz + 0.68 + index * 0.25],
      scale: [0.44, 0.03, 0.05],
    });
    slat.rotation.x = 0.46;
  }
}

function addNestBox(world: FarmWorld, parent: THREE.Group): void {
  const { gl, geometries, materials } = world;
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.coopPlankDark,
    position: [0.82, 0.5, -0.25],
    scale: [0.5, 0.4, 0.62],
  });
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.coopRoofWood,
    position: [0.82, 0.73, -0.25],
    scale: [0.58, 0.06, 0.7],
  });
  for (const x of [0.68, 0.94]) {
    addMesh(gl, {
      parent,
      geometry: geometries.box,
      program: materials.barnWindow,
      position: [x, 0.52, 0.09],
      scale: [0.16, 0.2, 0.03],
    });
    addMesh(gl, {
      parent,
      geometry: geometries.box,
      program: materials.hay,
      position: [x, 0.42, 0.095],
      scale: [0.16, 0.05, 0.04],
    });
  }
}

function addTrough(world: FarmWorld, parent: THREE.Group): void {
  const { gl, geometries, materials } = world;
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.coopPlankDark,
    position: [-0.98, 0.1, 0.5],
    scale: [0.46, 0.18, 0.22],
  });
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.water,
    position: [-0.98, 0.2, 0.5],
    scale: [0.36, 0.03, 0.14],
  });
}

function addChicken(
  world: FarmWorld,
  parent: THREE.Group,
  [x, z]: readonly [number, number],
): THREE.Group {
  const { gl, geometries, materials } = world;
  const bird = new THREE.Group();
  bird.name = 'chicken';
  bird.position.set(x, COOP_CHICKEN_Y, z);
  bird.userData.eggTowerDynamic = true;
  bird.userData.eggTowerKeep = true;
  parent.add(bird);
  addMesh(gl, {
    parent: bird,
    geometry: geometries.sphere,
    program: materials.chicken,
    position: [0, 0.13, 0],
    scale: [0.34, 0.4, 0.3],
  });
  addMesh(gl, {
    parent: bird,
    geometry: geometries.sphere,
    program: materials.chicken,
    position: [0, 0.32, 0.12],
    scale: [0.22, 0.22, 0.22],
  });
  addMesh(gl, {
    parent: bird,
    geometry: geometries.box,
    program: materials.chickenBeak,
    position: [0, 0.29, 0.25],
    scale: [0.09, 0.08, 0.12],
  });
  addMesh(gl, {
    parent: bird,
    geometry: geometries.box,
    program: materials.chickenComb,
    position: [0, 0.46, 0.12],
    scale: [0.08, 0.1, 0.11],
  });
  return bird;
}

function addCoopSign(
  world: FarmWorld,
  parent: THREE.Group,
  coopNumber: number,
): void {
  const { gl, geometries, materials } = world;
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.coopPlankDark,
    position: [-1.12, 0.3, YARD_Z + 0.02],
    scale: [0.08, 0.6, 0.08],
  });
  const label = createLabelCanvas(256, 96);
  const sprite = createCanvasSprite(gl, label.canvas);
  const mesh = createSpriteMesh(gl, sprite);
  mesh.userData.eggTowerKeep = true;
  mesh.userData.eggTowerGlbExclude = true;
  parent.add(mesh);
  mesh.position.set(-1.12, 0.78, YARD_Z + 0.04);
  mesh.rotation.set(BILLBOARD_PITCH, 0, 0);
  mesh.scale.set(256 * 0.0027, 96 * 0.0027, 1);
  mesh.visible = true;
  refreshCanvasSprite(
    sprite,
    () =>
      drawPill(label, {
        text: `Coop ${coopNumber}`,
        background: '#7a4e2d',
        foreground: '#f7ecd2',
        fontSize: 44,
        padX: 22,
        padY: 14,
      }),
    `coop-sign-${coopNumber}`,
  );
}

function addTierTwoDetails(world: FarmWorld, parent: THREE.Group): void {
  const { gl, geometries, materials } = world;
  // Second nest box on the back wall and a small dormer window.
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.coopPlankDark,
    position: [0.82, 0.5, -0.98],
    scale: [0.5, 0.4, 0.5],
  });
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.coopRoofWood,
    position: [0.82, 0.73, -0.98],
    scale: [0.58, 0.06, 0.58],
  });
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.barnWindow,
    position: [-0.24, 1.22, 0.54],
    scale: [0.3, 0.3, 0.04],
  });
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.barnTrim,
    position: [-0.24, 1.22, 0.55],
    scale: [0.05, 0.31, 0.04],
  });
  // Feed barrel beside the trough.
  addMesh(gl, {
    parent,
    geometry: geometries.cylinder,
    program: materials.barrel,
    position: [-1.02, 0.22, 0.05],
    scale: [0.24, 0.42, 0.24],
  });
}

function addTierThreeDetails(world: FarmWorld, parent: THREE.Group): void {
  const { gl, geometries, materials } = world;
  // Wide side extension with a second pitched roof and a weathervane.
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.coopPlank,
    position: [-0.98, 0.68, -0.38],
    scale: [0.62, 0.68, 0.94],
  });
  addMesh(gl, {
    parent,
    geometry: geometries.gable,
    program: materials.coopRoofWood,
    position: [-0.98, 1.02, -0.38],
    scale: [0.66, 0.56, 1.42],
    rotationY: Math.PI / 2,
  });
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.barnTrim,
    position: [-0.24, 1.9, -0.38],
    scale: [0.07, 0.5, 0.07],
  });
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.star,
    position: [-0.12, 2.08, -0.38],
    scale: [0.28, 0.2, 0.05],
  });
  // Extra flower boxes under the front window.
  for (const x of [-0.52, 0.04]) {
    addMesh(gl, {
      parent,
      geometry: geometries.box,
      program: materials.barnTrim,
      position: [x, 0.76, 0.6],
      scale: [0.4, 0.09, 0.14],
    });
    addMesh(gl, {
      parent,
      geometry: geometries.sphere,
      program: materials.chickenComb,
      position: [x - 0.08, 0.86, 0.62],
      scale: [0.12, 0.1, 0.12],
    });
    addMesh(gl, {
      parent,
      geometry: geometries.sphere,
      program: materials.star,
      position: [x + 0.08, 0.86, 0.62],
      scale: [0.12, 0.1, 0.12],
    });
  }
}

/** Builds a full coop yard, tiered coop model groups and chickens. */
export function buildCoopYard(
  world: FarmWorld,
  parent: THREE.Group,
  coopNumber: number,
  chickenCount: number,
): { chickens: THREE.Group[]; tiers: THREE.Group[] } {
  const tierBase = new THREE.Group();
  parent.add(tierBase);
  addCoopHouse(world, tierBase);
  addNestBox(world, tierBase);
  addTrough(world, tierBase);

  const tierTwo = new THREE.Group();
  parent.add(tierTwo);
  tierTwo.visible = false;
  addTierTwoDetails(world, tierTwo);

  const tierThree = new THREE.Group();
  parent.add(tierThree);
  tierThree.visible = false;
  addTierThreeDetails(world, tierThree);

  addYardFence(world, parent);
  addCoopSign(world, parent, coopNumber);
  const chickens: THREE.Group[] = [];
  for (let index = 0; index < chickenCount; index += 1) {
    chickens.push(addChicken(world, parent, [0, 0]));
  }
  return { chickens, tiers: [tierBase, tierTwo, tierThree] };
}
