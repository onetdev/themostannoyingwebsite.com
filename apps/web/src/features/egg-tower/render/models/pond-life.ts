import * as THREE from 'three';
import { FARM_LAYOUT, type GameState, type SimulationEvent } from '../../game';
import {
  createDuckSwim,
  DUCK_CRUISE_SPEED,
  type DuckSwimState,
  stepDuckSwim,
} from '../actors/duck-swim';
import {
  convergeFishOnFeed,
  createFishSchool,
  FISH_COUNT,
  type FishSchoolState,
  stepFishSchool,
} from '../actors/fish-school';
import { pickCrumbTargets } from '../actors/pond-nav';
import {
  createLabelCanvas,
  createSpriteMesh,
  drawSquircleLabel,
  type LabelCanvas,
} from '../core/draw-sprite';
import { addMesh } from '../core/mesh';
import {
  type CanvasSprite,
  createCanvasSprite,
  refreshCanvasSprite,
} from '../core/textures';
import type { FarmWorld } from '../core/world';

const RIPPLE_POOL_SIZE = 16;
const CRUMB_POOL_SIZE = 12;
const LABEL_SIZE = 512;
const LABEL_SCALE = 0.00145;
const FEED_LABEL_Y = 0.26;
const CRUMB_START_Y = 0.95;
const CRUMB_LAND_Y = 0.07;
const RIPPLE_Y = 0.07;
const DUCK_WAKE_INTERVAL = 0.45;

export interface PondFeedLabel {
  title: string;
  cost: string;
  lockedLabel: string;
}

interface RippleSlot {
  mesh: THREE.Mesh;
  active: boolean;
  start: number;
  duration: number;
  maxRadius: number;
}

interface CrumbSlot {
  mesh: THREE.Mesh;
  active: boolean;
  start: number;
  duration: number;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
}

interface FeedLabelView {
  group: THREE.Group;
  mesh: THREE.Mesh;
  sprite: CanvasSprite;
  canvas: LabelCanvas;
}

export interface PondLife {
  world: FarmWorld;
  duck: THREE.Group;
  fish: THREE.Group[];
  ripples: RippleSlot[];
  crumbs: CrumbSlot[];
  feedLabel: FeedLabelView;
  duckState: DuckSwimState;
  fishSchool: FishSchoolState;
  nextRipple: number;
  nextCrumb: number;
  wakeTimer: number;
  feedSerial: number;
}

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

function spawnRipple(life: PondLife, spawn: RippleSpawn): void {
  const index = life.nextRipple % life.ripples.length;
  const ripple = life.ripples[index];
  if (!ripple) {
    return;
  }
  life.nextRipple = index + 1;
  ripple.active = true;
  ripple.start = spawn.elapsed;
  ripple.duration = spawn.duration;
  ripple.maxRadius = spawn.maxRadius;
  ripple.mesh.position.set(spawn.x, RIPPLE_Y, spawn.z);
  ripple.mesh.scale.set(0.05, 0.012, 0.05);
  ripple.mesh.visible = true;
}

function updateRipples(life: PondLife, elapsed: number): void {
  for (const ripple of life.ripples) {
    if (!ripple.active) {
      ripple.mesh.visible = false;
      continue;
    }
    const t = (elapsed - ripple.start) / Math.max(0.01, ripple.duration);
    if (t >= 1 || t < 0) {
      ripple.active = false;
      ripple.mesh.visible = false;
      continue;
    }
    const eased = 1 - (1 - t) * (1 - t);
    const radius = ripple.maxRadius * (0.25 + 0.75 * eased);
    const thickness = Math.max(0.004, 0.03 * (1 - t));
    ripple.mesh.scale.set(radius * 2, thickness, radius * 2);
    ripple.mesh.visible = true;
  }
}

export interface CrumbSpawn {
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  start: number;
  duration: number;
}

function spawnCrumb(life: PondLife, spawn: CrumbSpawn): void {
  const index = life.nextCrumb % life.crumbs.length;
  const crumb = life.crumbs[index];
  if (!crumb) {
    return;
  }
  life.nextCrumb = index + 1;
  crumb.active = true;
  crumb.start = spawn.start;
  crumb.duration = spawn.duration;
  crumb.fromX = spawn.fromX;
  crumb.fromZ = spawn.fromZ;
  crumb.toX = spawn.toX;
  crumb.toZ = spawn.toZ;
  crumb.mesh.visible = false;
}

function updateCrumbs(life: PondLife, elapsed: number): void {
  for (const crumb of life.crumbs) {
    if (!crumb.active) {
      crumb.mesh.visible = false;
      continue;
    }
    if (elapsed < crumb.start) {
      crumb.mesh.visible = false;
      continue;
    }
    const t = (elapsed - crumb.start) / Math.max(0.01, crumb.duration);
    if (t >= 1) {
      crumb.active = false;
      crumb.mesh.visible = false;
      spawnRipple(life, {
        x: crumb.toX,
        z: crumb.toZ,
        elapsed,
        maxRadius: 0.38,
        duration: 0.8,
      });
      continue;
    }
    const x = crumb.fromX + (crumb.toX - crumb.fromX) * t;
    const z = crumb.fromZ + (crumb.toZ - crumb.fromZ) * t;
    const y =
      CRUMB_START_Y +
      (CRUMB_LAND_Y - CRUMB_START_Y) * t +
      Math.sin(Math.PI * t) * 0.22;
    crumb.mesh.position.set(x, y, z);
    crumb.mesh.rotation.x = t * 6;
    crumb.mesh.visible = true;
  }
}

interface FeedSpawn {
  originX: number;
  originZ: number;
  count: number;
  elapsed: number;
  serial: number;
}

function spawnFeed(life: PondLife, spawn: FeedSpawn): void {
  const targets = pickCrumbTargets(
    { x: spawn.originX, z: spawn.originZ },
    spawn.count,
    spawn.serial,
  );
  convergeFishOnFeed(life.fishSchool, targets);
  targets.forEach((target, index) => {
    spawnCrumb(life, {
      fromX: spawn.originX,
      fromZ: spawn.originZ,
      toX: target.x,
      toZ: target.z,
      start: spawn.elapsed + index * 0.085,
      duration: 0.5 + (index % 3) * 0.07,
    });
  });
  spawnRipple(life, {
    x: spawn.originX + 0.5,
    z: spawn.originZ,
    elapsed: spawn.elapsed + 0.2,
    maxRadius: 0.5,
    duration: 0.9,
  });
}

function syncDuck(
  life: PondLife,
  state: GameState,
  elapsed: number,
  deltaSeconds: number,
): void {
  const visible = state.buildings.pondDuck;
  life.duck.visible = visible;
  if (!visible) {
    return;
  }
  const pierBuilt = state.buildings.pierBuilt;
  life.duckState = stepDuckSwim(
    life.duckState,
    deltaSeconds,
    pierBuilt,
    elapsed + 0.37,
  );
  const duck = life.duckState;
  const speedRatio = Math.min(1, duck.speed / DUCK_CRUISE_SPEED);
  const bob = Math.sin(elapsed * 3.2 + 0.6) * (0.011 + speedRatio * 0.01);
  const duckGroup = life.duck;
  duckGroup.position.set(duck.x, 0.03 + bob, duck.z);
  duckGroup.rotation.y = duck.heading;
  duckGroup.rotation.z = Math.sin(elapsed * 2.1) * 0.05 * speedRatio;
  if (speedRatio > 0.35) {
    life.wakeTimer -= deltaSeconds;
    if (life.wakeTimer <= 0) {
      life.wakeTimer = DUCK_WAKE_INTERVAL;
      spawnRipple(life, {
        x: duck.x - Math.sin(duck.heading) * 0.34,
        z: duck.z - Math.cos(duck.heading) * 0.34,
        elapsed,
        maxRadius: 0.28,
        duration: 0.75,
      });
    }
  }
}

function syncFish(
  life: PondLife,
  state: GameState,
  elapsed: number,
  deltaSeconds: number,
): void {
  const visible = state.buildings.pondFish;
  if (!visible) {
    for (const mesh of life.fish) {
      mesh.visible = false;
    }
    return;
  }
  stepFishSchool(life.fishSchool, deltaSeconds, state.buildings.pierBuilt);
  life.fish.forEach((mesh, index) => {
    const fish = life.fishSchool[index];
    if (!fish) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.position.set(
      fish.x,
      0.072 + Math.sin(elapsed * 4.2 + fish.phase) * 0.006,
      fish.z,
    );
    mesh.rotation.y = fish.heading;
  });
}

function syncFeedLabel(
  life: PondLife,
  state: GameState,
  label: PondFeedLabel | undefined,
): void {
  const visible = state.buildings.pierBuilt && state.buildings.pondFish;
  life.feedLabel.group.visible = visible;
  if (!visible || !label) {
    return;
  }
  const locked = state.worker.carriedWheat < 1 || state.pondFeed.cooldown > 0;
  refreshCanvasSprite(
    life.feedLabel.sprite,
    () =>
      drawSquircleLabel(life.feedLabel.canvas, {
        title: label.title,
        cost: label.cost,
        locked,
        lockedLabel: label.lockedLabel,
      }),
    `${label.title}|${label.cost}|${label.lockedLabel}|${locked}`,
  );
}

export interface PondLifeSyncOptions {
  state: GameState;
  events: readonly SimulationEvent[];
  elapsed: number;
  deltaSeconds: number;
  feedLabel?: PondFeedLabel;
}

/** Advances and renders every pond creature, crumb and splash. */
export function syncPondLife(
  life: PondLife,
  options: PondLifeSyncOptions,
): void {
  const { state, events, elapsed, deltaSeconds, feedLabel } = options;
  for (const event of events) {
    if (event.type !== 'pond-fed') {
      continue;
    }
    life.feedSerial += 1;
    spawnFeed(life, {
      originX: event.x,
      originZ: event.z,
      count: event.count,
      elapsed,
      serial: life.feedSerial,
    });
  }
  syncDuck(life, state, elapsed, deltaSeconds);
  syncFish(life, state, elapsed, deltaSeconds);
  updateCrumbs(life, elapsed);
  updateRipples(life, elapsed);
  syncFeedLabel(life, state, feedLabel);
}
