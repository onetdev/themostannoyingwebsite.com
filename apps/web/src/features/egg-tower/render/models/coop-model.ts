import * as THREE from 'three';
import { COOP_YARD_ROAM } from '../../game';
import { BILLBOARD_PITCH } from '../core/camera';
import {
  createLabelCanvas,
  createSpriteMesh,
  drawPill,
} from '../core/draw-sprite';
import { addMesh } from '../core/mesh';
import { createCanvasSprite, refreshCanvasSprite } from '../core/textures';
import type { FarmWorld } from '../core/world';

/**
 * Runtime-only coop visuals. The coop house, yard fence, signpost and tiers are
 * authored in the Blender GLBs; these pieces stay procedural because they
 * animate or render DOM text at runtime.
 */
export const COOP_CHICKEN_Y = 0.06;
export { COOP_YARD_ROAM };

export function createChicken(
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

/** Canvas label sprite for a coop; positioned by the GLB `coopSign` anchor. */
export function createCoopSign(
  world: FarmWorld,
  parent: THREE.Group,
  coopNumber: number,
): THREE.Mesh {
  const { gl } = world;
  const label = createLabelCanvas(256, 96);
  const sprite = createCanvasSprite(gl, label.canvas);
  const mesh = createSpriteMesh(gl, sprite);
  mesh.userData.eggTowerKeep = true;
  mesh.userData.eggTowerGlbExclude = true;
  parent.add(mesh);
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
  return mesh;
}
