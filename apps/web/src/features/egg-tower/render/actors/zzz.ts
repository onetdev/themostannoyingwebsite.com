import * as THREE from 'three';
import { addMesh } from '../core/mesh';
import type { FarmWorld } from '../core/world';

export interface ZzzIndicator {
  group: THREE.Group;
  zees: THREE.Group[];
}

const ZEE_COUNT = 3;
const CYCLE_DURATION = 2.6;
const ZEE_TILT = -0.75;

function buildZee(world: FarmWorld, parent: THREE.Group): THREE.Group {
  const { gl, geometries, materials } = world;
  const zee = new THREE.Group();
  parent.add(zee);
  addMesh(gl, {
    parent: zee,
    geometry: geometries.box,
    program: materials.zzz,
    position: [0, 0.12, 0],
    scale: [0.22, 0.05, 0.05],
  });
  addMesh(gl, {
    parent: zee,
    geometry: geometries.box,
    program: materials.zzz,
    position: [0, 0, 0],
    scale: [0.05, 0.28, 0.05],
    rotationY: 0,
  }).rotation.z = Math.PI / 4;
  addMesh(gl, {
    parent: zee,
    geometry: geometries.box,
    program: materials.zzz,
    position: [0, -0.12, 0],
    scale: [0.22, 0.05, 0.05],
  });
  return zee;
}

export function createZzzIndicator(
  world: FarmWorld,
  parent: THREE.Group,
  position: [number, number, number],
): ZzzIndicator {
  const group = new THREE.Group();
  group.position.set(...position);
  group.rotation.x = ZEE_TILT;
  group.userData.eggTowerKeep = true;
  group.userData.eggTowerGlbExclude = true;
  parent.add(group);
  group.visible = false;

  const zees: THREE.Group[] = [];
  for (let index = 0; index < ZEE_COUNT; index += 1) {
    zees.push(buildZee(world, group));
  }
  return { group, zees };
}

export function updateZzzIndicator(
  indicator: ZzzIndicator,
  elapsed: number,
  visible: boolean,
) {
  indicator.group.visible = visible;
  if (!visible) {
    return;
  }
  indicator.zees.forEach((zee, index) => {
    const phase =
      (((elapsed / CYCLE_DURATION + index / ZEE_COUNT) % 1) + 1) % 1;
    const rise = phase * 0.9;
    zee.position.set(Math.sin(phase * Math.PI) * 0.18, rise, 0);
    const scale = 0.45 + phase * 0.65;
    zee.scale.set(scale, scale, scale);
  });
}
