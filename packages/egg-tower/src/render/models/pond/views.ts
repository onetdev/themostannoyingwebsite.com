import * as THREE from 'three';
import { FARM_LAYOUT } from '#/game/layout/positions';
import { createDuckSwim } from '#/render/actors/duck-swim';
import { createFishSchool, FISH_COUNT } from '#/render/actors/fish-school';
import { createLabelCanvas, createSpriteMesh } from '#/render/core/draw-sprite';
import { addMesh } from '#/render/core/mesh';
import { createCanvasSprite } from '#/render/core/textures';
import type { FarmWorld } from '#/render/core/world';
import type { CrumbSlot, FeedLabelView, PondLife, RippleSlot } from './types';

const RIPPLE_POOL_SIZE = 16;
const CRUMB_POOL_SIZE = 12;
const LABEL_SIZE = 512;
const LABEL_SCALE = 0.00145;
const FEED_LABEL_Y = 0.26;
const RIPPLE_Y = 0.07;
const CRUMB_START_Y = 0.95;

function addDuck(world: FarmWorld): THREE.Group {
  const { gl, scene, geometries, materials } = world;
  const duck = new THREE.Group();
  scene.add(duck);

  addMesh(gl, {
    parent: duck,
    geometry: geometries.sphere,
    program: materials.duck,
    position: [0, 0.14, 0],
    scale: [0.34, 0.24, 0.5],
  });
  addMesh(gl, {
    parent: duck,
    geometry: geometries.sphere,
    program: materials.duck,
    position: [0, 0.32, 0.2],
    scale: [0.22, 0.22, 0.22],
  });
  addMesh(gl, {
    parent: duck,
    geometry: geometries.box,
    program: materials.chickenBeak,
    position: [0, 0.29, 0.34],
    scale: [0.11, 0.05, 0.14],
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: duck,
      geometry: geometries.sphere,
      program: materials.barnWindow,
      position: [side * 0.08, 0.35, 0.3],
      scale: [0.035, 0.035, 0.035],
    });
  }
  // Green head patch and a tiny tail.
  addMesh(gl, {
    parent: duck,
    geometry: geometries.sphere,
    program: materials.duckHead,
    position: [0, 0.37, 0.17],
    scale: [0.2, 0.16, 0.18],
  });
  addMesh(gl, {
    parent: duck,
    geometry: geometries.box,
    program: materials.duck,
    position: [0, 0.17, -0.28],
    scale: [0.12, 0.1, 0.16],
  });
  return duck;
}

function addFishMesh(world: FarmWorld): THREE.Group {
  const { gl, scene, geometries, materials } = world;
  const fish = new THREE.Group();
  scene.add(fish);
  addMesh(gl, {
    parent: fish,
    geometry: geometries.sphere,
    program: materials.fish,
    position: [0, 0.045, 0],
    scale: [0.15, 0.09, 0.32],
    castShadow: false,
  });
  addMesh(gl, {
    parent: fish,
    geometry: geometries.box,
    program: materials.fishFin,
    position: [0, 0.045, -0.2],
    scale: [0.12, 0.04, 0.12],
    castShadow: false,
  });
  fish.visible = false;
  return fish;
}

function addRippleSlot(world: FarmWorld): RippleSlot {
  const { gl, scene, geometries, materials } = world;
  const mesh = addMesh(gl, {
    parent: scene,
    geometry: geometries.cylinder,
    program: materials.splash,
    position: [0, RIPPLE_Y, 0],
    scale: [0.1, 0.01, 0.1],
    castShadow: false,
    receiveShadow: false,
  });
  mesh.visible = false;
  return {
    mesh,
    active: false,
    start: 0,
    duration: 0,
    maxRadius: 0.3,
  };
}

function addCrumbSlot(world: FarmWorld): CrumbSlot {
  const { gl, scene, geometries, materials } = world;
  const mesh = addMesh(gl, {
    parent: scene,
    geometry: geometries.sphere,
    program: materials.cornmeal,
    position: [0, CRUMB_START_Y, 0],
    scale: [0.055, 0.045, 0.055],
    castShadow: false,
    receiveShadow: false,
  });
  mesh.visible = false;
  return {
    mesh,
    active: false,
    start: 0,
    duration: 0.55,
    fromX: 0,
    fromZ: 0,
    toX: 0,
    toZ: 0,
  };
}

function createFeedLabel(world: FarmWorld): FeedLabelView {
  const { gl, scene } = world;
  const group = new THREE.Group();
  group.position.set(
    FARM_LAYOUT.pondFeed.x,
    FEED_LABEL_Y,
    FARM_LAYOUT.pondFeed.z,
  );
  scene.add(group);
  const canvas = createLabelCanvas(LABEL_SIZE, LABEL_SIZE);
  const sprite = createCanvasSprite(gl, canvas.canvas);
  const mesh = createSpriteMesh(gl, sprite);
  group.add(mesh);
  mesh.position.set(0, 0, 0);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(LABEL_SIZE * LABEL_SCALE, LABEL_SIZE * LABEL_SCALE, 1);
  mesh.visible = true;
  group.visible = false;
  return { group, mesh, sprite, canvas };
}

export function createPondLife(world: FarmWorld): PondLife {
  const duck = addDuck(world);
  duck.visible = false;
  const fish: THREE.Group[] = [];
  for (let index = 0; index < FISH_COUNT; index += 1) {
    fish.push(addFishMesh(world));
  }
  const ripples: RippleSlot[] = [];
  for (let index = 0; index < RIPPLE_POOL_SIZE; index += 1) {
    ripples.push(addRippleSlot(world));
  }
  const crumbs: CrumbSlot[] = [];
  for (let index = 0; index < CRUMB_POOL_SIZE; index += 1) {
    crumbs.push(addCrumbSlot(world));
  }
  return {
    world,
    duck,
    fish,
    ripples,
    crumbs,
    feedLabel: createFeedLabel(world),
    duckState: createDuckSwim(0),
    fishSchool: createFishSchool(),
    nextRipple: 0,
    nextCrumb: 0,
    wakeTimer: 0,
    feedSerial: 0,
  };
}

export interface RippleSpawn {
  x: number;
  z: number;
  elapsed: number;
  maxRadius: number;
  duration: number;
}
