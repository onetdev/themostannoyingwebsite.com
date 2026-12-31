import * as THREE from 'three';
import { renderConfig, trafficConfig } from '#/config';
import type { PickupTruckState } from '#/game/types';
import {
  createGroupOpacityFader,
  createShadowBlob,
  type GroupOpacityFader,
  type ShadowBlob,
} from '#/render/core/fade';
import type { ColorKey, Materials } from '#/render/core/materials';
import { addMesh } from '#/render/core/mesh';
import { getCustomerRoadSpan } from '#/render/core/road-layout';
import {
  advanceCarX,
  type CarState,
  getCarLaneZ,
  getCarOpacity,
  getTruckLaneBlocker,
  isCarAtExit,
  isCarEntryClear,
  rerollCarState,
  resolveCarSpeed,
} from '#/render/core/traffic-layout';
import type { FarmWorld } from '#/render/core/world';

export interface CarView {
  root: THREE.Group;
  body: THREE.Mesh;
  state: CarState;
  wheels: THREE.Object3D[];
  fader: GroupOpacityFader;
  shadowBlob: ShadowBlob;
  wheelPhase: number;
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
  const count = renderConfig.traffic.carPoolSize;
  for (let index = 0; index < count; index += 1) {
    const built = buildCar(world);
    const state = rerollCarState(random, span);
    // Evenly spaced initial positions so the pool never starts overlapped.
    state.x =
      span.minX +
      inset +
      ((index + 0.5) / count) * (span.maxX - span.minX - inset * 2);
    state.delay = index * 0.4 * random();
    const view: CarView = {
      ...built,
      state,
      fader: createGroupOpacityFader(),
      shadowBlob: createShadowBlob(built.root, 2.3, 1.3),
      wheelPhase: 0,
    };
    applyCarColor(world.materials, view);
    cars.push(view);
  }
  return { cars };
}

function hideCar(car: CarView): void {
  car.root.visible = false;
  car.fader(car.root, 0);
  car.shadowBlob.setOpacity(0);
}

function syncCarOpacity(world: FarmWorld, car: CarView): void {
  const span = getCustomerRoadSpan(world.islandSeed);
  const opacity = getCarOpacity(car.state, span);
  car.root.visible = opacity > 0;
  car.fader(car.root, opacity);
  car.shadowBlob.setOpacity(opacity);
}

function syncCarVisuals(world: FarmWorld, car: CarView): void {
  car.root.visible = true;
  car.root.position.set(car.state.x, 0, getCarLaneZ(car.state.direction));
  car.root.rotation.y = car.state.direction > 0 ? 0 : Math.PI;
  for (const wheel of car.wheels) {
    wheel.rotation.x = Math.PI / 2 + car.wheelPhase;
  }
  applyCarColor(world.materials, car);
}

function syncCarTransform(world: FarmWorld, car: CarView): void {
  syncCarVisuals(world, car);
  syncCarOpacity(world, car);
}

/**
 * Advances all ambient cars sequentially: lane-mates follow the nearest
 * active leader (slowing or stopping so they never overlap) and yield to the
 * pickup truck's lane footprint. Entry candidates activate in index order
 * against an explicit `active` mask so simultaneous arrivals never deadlock.
 */
export function updateTraffic(
  world: FarmWorld,
  traffic: Traffic,
  dt: number,
  truck?: PickupTruckState,
): void {
  const span = getCustomerRoadSpan(world.islandSeed);
  const cars = traffic.cars;
  const active = cars.map((car) => car.state.delay <= 0);
  const westBlocker = truck ? getTruckLaneBlocker(truck, -1) : null;
  const eastBlocker = truck ? getTruckLaneBlocker(truck, 1) : null;

  cars.forEach((car, index) => {
    if (!active[index]) {
      car.state.delay -= dt;
      if (car.state.delay <= 0) {
        const states = cars.map((other) => other.state);
        if (isCarEntryClear(states, active, index)) {
          active[index] = true;
          car.state.delay = 0;
        } else {
          car.state.delay = trafficConfig.minDelay * 0.3;
          hideCar(car);
          return;
        }
      } else {
        hideCar(car);
        return;
      }
    }

    const states = cars.map((other) => other.state);
    const state = car.state;
    const blocker = state.direction < 0 ? westBlocker : eastBlocker;
    const effectiveSpeed = resolveCarSpeed(states, active, index, blocker);
    car.wheelPhase += effectiveSpeed * dt * 2.4;
    state.x = advanceCarX({
      x: state.x,
      direction: state.direction,
      speed: effectiveSpeed,
      dt,
    });
    if (isCarAtExit(state, span)) {
      // Fully transparent at the exit edge: re-enter from the other side.
      car.state = rerollCarState(Math.random, span);
      active[index] = false;
      hideCar(car);
      return;
    }
    syncCarTransform(world, car);
  });
}
