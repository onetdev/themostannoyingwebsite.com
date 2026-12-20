import * as THREE from 'three';
import { addMesh } from '../core/mesh';
import type { FarmWorld } from '../core/world';

export interface FigureRig {
  root: THREE.Group;
  torso: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  head: THREE.Group;
}

export interface FigureStyle {
  shirt: THREE.Material;
  pants?: THREE.Material;
  skin?: THREE.Material;
  hair?: THREE.Material;
  hat?: 'straw' | 'cap' | 'bandana' | null;
  hatColor?: THREE.Material;
  apron?: THREE.Material;
}

const ARM_LENGTH = 0.62;
const LEG_LENGTH = 0.56;

function addShoe(
  world: FarmWorld,
  parent: THREE.Group,
  x: number,
  shoe: THREE.Material,
): void {
  addMesh(world.gl, {
    parent,
    geometry: world.geometries.box,
    program: shoe,
    position: [x, 0.035, 0.045],
    scale: [0.2, 0.09, 0.3],
  });
}

function addStrawHat(
  world: FarmWorld,
  parent: THREE.Group,
  hatColor: THREE.Material,
): void {
  addMesh(world.gl, {
    parent,
    geometry: world.geometries.cylinder,
    program: hatColor,
    position: [0, 0.19, 0],
    scale: [0.62, 0.05, 0.62],
  });
  addMesh(world.gl, {
    parent,
    geometry: world.geometries.cylinder,
    program: hatColor,
    position: [0, 0.31, 0],
    scale: [0.36, 0.18, 0.36],
  });
  addMesh(world.gl, {
    parent,
    geometry: world.geometries.cylinder,
    program: world.materials.strawHatBand,
    position: [0, 0.22, 0],
    scale: [0.4, 0.04, 0.4],
  });
}

function addCap(
  world: FarmWorld,
  parent: THREE.Group,
  capColor: THREE.Material,
): void {
  addMesh(world.gl, {
    parent,
    geometry: world.geometries.sphere,
    program: capColor,
    position: [0, 0.16, 0],
    scale: [0.46, 0.3, 0.46],
  });
  addMesh(world.gl, {
    parent,
    geometry: world.geometries.box,
    program: capColor,
    position: [0, 0.12, 0.24],
    scale: [0.4, 0.05, 0.3],
  });
}

function addBandana(
  world: FarmWorld,
  parent: THREE.Group,
  color: THREE.Material,
): void {
  addMesh(world.gl, {
    parent,
    geometry: world.geometries.cylinder,
    program: color,
    position: [0, 0.15, 0],
    scale: [0.45, 0.1, 0.45],
  });
  addMesh(world.gl, {
    parent,
    geometry: world.geometries.box,
    program: color,
    position: [0, 0.11, -0.26],
    scale: [0.14, 0.12, 0.1],
  });
}

function addHair(
  world: FarmWorld,
  parent: THREE.Group,
  hair: THREE.Material,
  hasHat: boolean,
): void {
  // Under a hat the hair sits lower and flatter so it stays below the brim
  // (y = 0.19) instead of poking through the crown.
  addMesh(world.gl, {
    parent,
    geometry: world.geometries.sphere,
    program: hair,
    position: [0, hasHat ? 0.02 : 0.1, -0.06],
    scale: hasHat ? [0.43, 0.24, 0.41] : [0.44, 0.3, 0.42],
  });
  if (!hasHat) {
    addMesh(world.gl, {
      parent,
      geometry: world.geometries.box,
      program: hair,
      position: [0, 0.0, 0.2],
      scale: [0.38, 0.12, 0.14],
    });
  }
}

/**
 * Builds a small articulated low-poly humanoid: torso, hips, separate swinging
 * arms and legs with shoes, a head with hair, optional hat and optional apron.
 */
export function createFigure(world: FarmWorld, style: FigureStyle): FigureRig {
  const { gl, geometries, materials } = world;
  const skin = style.skin ?? materials.workerHead;
  const pants = style.pants ?? materials.customerHair;
  const hair = style.hair ?? materials.customerHair;
  const shoe = materials.workerShoe;

  const root = new THREE.Group();
  root.name = 'figure';

  const torso = addMesh(gl, {
    parent: root,
    geometry: geometries.cylinder,
    program: style.shirt,
    position: [0, 0.88, 0],
    scale: [0.46, 0.62, 0.36],
  });
  torso.name = 'torso';
  addMesh(gl, {
    parent: root,
    geometry: geometries.cylinder,
    program: pants,
    position: [0, 0.56, 0],
    scale: [0.48, 0.18, 0.38],
  });

  if (style.apron) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: style.apron,
      position: [0, 0.78, 0.2],
      scale: [0.36, 0.56, 0.04],
    });
  }

  const leftArm = new THREE.Group();
  leftArm.name = 'leftArm';
  leftArm.position.set(-0.28, 1.14, 0);
  root.add(leftArm);
  addMesh(gl, {
    parent: leftArm,
    geometry: geometries.cylinder,
    program: style.shirt,
    position: [0, -ARM_LENGTH / 2, 0],
    scale: [0.15, ARM_LENGTH, 0.15],
  });
  addMesh(gl, {
    parent: leftArm,
    geometry: geometries.sphere,
    program: skin,
    position: [0, -ARM_LENGTH - 0.03, 0],
    scale: [0.15, 0.15, 0.15],
  });

  const rightArm = new THREE.Group();
  rightArm.name = 'rightArm';
  rightArm.position.set(0.28, 1.14, 0);
  root.add(rightArm);
  addMesh(gl, {
    parent: rightArm,
    geometry: geometries.cylinder,
    program: style.shirt,
    position: [0, -ARM_LENGTH / 2, 0],
    scale: [0.15, ARM_LENGTH, 0.15],
  });
  addMesh(gl, {
    parent: rightArm,
    geometry: geometries.sphere,
    program: skin,
    position: [0, -ARM_LENGTH - 0.03, 0],
    scale: [0.15, 0.15, 0.15],
  });

  const leftLeg = new THREE.Group();
  leftLeg.name = 'leftLeg';
  leftLeg.position.set(-0.13, LEG_LENGTH + 0.06, 0);
  root.add(leftLeg);
  addMesh(gl, {
    parent: leftLeg,
    geometry: geometries.box,
    program: pants,
    position: [0, -LEG_LENGTH / 2, 0],
    scale: [0.19, LEG_LENGTH, 0.22],
  });
  addShoe(world, leftLeg, 0, shoe);

  const rightLeg = new THREE.Group();
  rightLeg.name = 'rightLeg';
  rightLeg.position.set(0.13, LEG_LENGTH + 0.06, 0);
  root.add(rightLeg);
  addMesh(gl, {
    parent: rightLeg,
    geometry: geometries.box,
    program: pants,
    position: [0, -LEG_LENGTH / 2, 0],
    scale: [0.19, LEG_LENGTH, 0.22],
  });
  addShoe(world, rightLeg, 0, shoe);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 1.52, 0);
  root.add(head);
  addMesh(gl, {
    parent: head,
    geometry: geometries.sphere,
    program: skin,
    position: [0, 0, 0],
    scale: [0.44, 0.46, 0.42],
  });
  addHair(world, head, hair, style.hat !== null && style.hat !== undefined);
  if (style.hat === 'straw') {
    addStrawHat(world, head, style.hatColor ?? materials.strawHat);
  } else if (style.hat === 'cap') {
    addCap(world, head, style.hatColor ?? style.shirt);
  } else if (style.hat === 'bandana') {
    addBandana(world, head, style.hatColor ?? style.shirt);
  }

  return { root, torso, leftArm, rightArm, leftLeg, rightLeg, head };
}

/**
 * Applies a simple walking cycle to the rig. `phase` is the animation clock.
 */
export function animateFigure(
  rig: FigureRig,
  phase: number,
  moving: boolean,
  amplitude = 0.5,
): void {
  const swing = moving ? Math.sin(phase) * amplitude : 0;
  rig.leftLeg.rotation.x = swing;
  rig.rightLeg.rotation.x = -swing;
  rig.leftArm.rotation.x = -swing * 0.8;
  rig.rightArm.rotation.x = swing * 0.8;
}
