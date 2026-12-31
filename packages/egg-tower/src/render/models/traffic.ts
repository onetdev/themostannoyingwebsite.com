import * as THREE from 'three';
import { renderConfig } from '#/config';
import {
  createGroupOpacityFader,
  type GroupOpacityFader,
} from '#/render/core/fade';
import type { ColorKey, Materials } from '#/render/core/materials';
import { addMesh } from '#/render/core/mesh';
import { getCustomerRoadSpan } from '#/render/core/road-layout';
import {
  advanceCarX,
  type CarState,
  getCarLaneZ,
  getCarOpacity,
  isCarAtExit,
  rerollCarState,
} from '#/render/core/traffic-layout';
import type { FarmWorld } from '#/render/core/world';

export interface CarView {
  root: THREE.Group;
  body: THREE.Mesh;
  state: CarState;
  wheels: THREE.Object3D[];
  fader: GroupOpacityFader;
}

export interface Traffic {
  cars: CarView[];
}

const CAR_COLOR_KEYS: readonly ColorKey[] = [
  'carRed',
  'carBlue',
  'carYellow',
  'carGreen',
  'carWhite',
];

function buildCar(world: FarmWorld): {
  root: THREE.Group;
  body: THREE.Mesh;
  wheels: THREE.Object3D[];
} {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  world.scene.add(root);

  const body = addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.carRed,
    position: [0, 0.36, 0],
    scale: [1.6, 0.36, 0.82],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.carRed,
    position: [-0.1, 0.64, 0],
    scale: [0.86, 0.3, 0.74],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.carGlass,
    position: [0.34, 0.63, 0],
    scale: [0.3, 0.2, 0.76],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.carGlass,
    position: [-0.54, 0.63, 0],
    scale: [0.3, 0.2, 0.76],
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.headlight,
      position: [0.81, 0.38, side * 0.26],
      scale: [0.05, 0.12, 0.16],
    });
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.taillight,
      position: [-0.81, 0.38, side * 0.26],
      scale: [0.05, 0.11, 0.14],
    });
  }

  const wheels: THREE.Object3D[] = [];
  for (const x of [-0.5, 0.5]) {
    for (const z of [-0.42, 0.42]) {
      const wheel = addMesh(gl, {
        parent: root,
        geometry: geometries.cylinder,
        program: materials.tire,
        position: [x, 0.17, z],
        scale: [0.34, 0.14, 0.34],
      });
      wheel.rotation.x = Math.PI / 2;
      wheels.push(wheel);
    }
  }
  return { root, body, wheels };
}

function applyCarColor(materials: Materials, car: CarView): void {
  const colorKey =
    CAR_COLOR_KEYS[car.state.colorIndex % CAR_COLOR_KEYS.length] ?? 'carRed';
  car.body.material = materials[colorKey];
}

export function createTraffic(
  world: FarmWorld,
  random: () => number = Math.random,
): Traffic {
  const span = getCustomerRoadSpan(world.islandSeed);
  const cars: CarView[] = [];
  const inset = renderConfig.traffic.edgeInset;
  for (let index = 0; index < renderConfig.traffic.carPoolSize; index += 1) {
    const built = buildCar(world);
    const state = rerollCarState(random, span);
    // Stagger initial cars along the road so they do not all overlap.
    state.x =
      span.minX + inset + random() * (span.maxX - span.minX - inset * 2);
    state.delay = index * 0.4 * random();
    const view: CarView = { ...built, state, fader: createGroupOpacityFader() };
    applyCarColor(world.materials, view);
    cars.push(view);
  }
  return { cars };
}

function syncCarTransform(
  world: FarmWorld,
  car: CarView,
  dt: number,
  random: () => number,
): void {
  const span = getCustomerRoadSpan(world.islandSeed);
  if (car.state.delay > 0) {
    car.state.delay -= dt;
    car.root.visible = false;
    car.fader(car.root, 0);
    return;
  }
  car.state.x = advanceCarX({
    x: car.state.x,
    direction: car.state.direction,
    speed: car.state.speed,
    dt,
  });
  if (isCarAtExit(car.state, span)) {
    // Fully transparent at the exit edge: re-enter from the other side.
    car.state = rerollCarState(random, span);
    applyCarColor(world.materials, car);
    car.root.position.set(car.state.x, 0, getCarLaneZ(car.state.direction));
    car.root.visible = false;
    car.fader(car.root, 0);
    return;
  }
  const opacity = getCarOpacity(car.state, span);
  car.root.visible = opacity > 0;
  car.fader(car.root, opacity);
  car.root.position.set(car.state.x, 0, getCarLaneZ(car.state.direction));
  car.root.rotation.y = car.state.direction > 0 ? 0 : Math.PI;
  const spin = car.state.x * 2.4;
  for (const wheel of car.wheels) {
    wheel.rotation.x = Math.PI / 2 + spin;
  }
}

export function updateTraffic(
  world: FarmWorld,
  traffic: Traffic,
  dt: number,
  random: () => number = Math.random,
): void {
  for (const car of traffic.cars) {
    syncCarTransform(world, car, dt, random);
  }
}
