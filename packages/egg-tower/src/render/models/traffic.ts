import * as THREE from 'three';
import { createTrafficState } from '#/game/sim/traffic';
import { getCarEdgeProgress, getCarLaneZ } from '#/game/sim/traffic-layout';
import type { CarState, GameState } from '#/game/types';
import { getEnterScale } from '#/render/core/enter-scale';
import type { ColorKey, Materials } from '#/render/core/materials';
import { addMesh } from '#/render/core/mesh';
import { getCustomerRoadSpan } from '#/render/core/road-layout';
import {
  createVehicleLights,
  type VehicleLights,
} from '#/render/core/vehicle-lights';
import type { FarmWorld } from '#/render/core/world';
import {
  createVehicleLightView,
  syncVehicleLightView,
  type VehicleLightView,
} from './vehicle-lights-view';

export interface CarView {
  root: THREE.Group;
  body: THREE.Mesh;
  state: CarState;
  wheels: THREE.Object3D[];
  wheelPhase: number;
  lights: VehicleLightView;
}

export interface Traffic {
  cars: CarView[];
  lights: VehicleLights;
}

const CAR_COLOR_KEYS: readonly ColorKey[] = [
  'carRed',
  'carBlue',
  'carYellow',
  'carGreen',
  'carWhite',
];

/** Car local +X is its forward axis; the night beam points that way. */
const CAR_BEAM_OFFSET = 0.8 + 1.3;

function buildCar(
  world: FarmWorld,
  lights: VehicleLights,
): {
  root: THREE.Group;
  body: THREE.Mesh;
  wheels: THREE.Object3D[];
  lightView: VehicleLightView;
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

  const headlamps: THREE.Mesh[] = [];
  const taillamps: THREE.Mesh[] = [];
  const headPositions: [number, number, number][] = [];
  const tailPositions: [number, number, number][] = [];
  for (const side of [-1, 1]) {
    headlamps.push(
      addMesh(gl, {
        parent: root,
        geometry: geometries.box,
        program: materials.headlight,
        position: [0.81, 0.38, side * 0.26],
        scale: [0.05, 0.12, 0.16],
      }),
    );
    headPositions.push([0.81, 0.38, side * 0.26]);
    taillamps.push(
      addMesh(gl, {
        parent: root,
        geometry: geometries.box,
        program: materials.taillight,
        position: [-0.81, 0.38, side * 0.26],
        scale: [0.05, 0.11, 0.14],
      }),
    );
    tailPositions.push([-0.81, 0.38, side * 0.26]);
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

  const lightView = createVehicleLightView(world, root, lights, {
    headlamps,
    taillamps,
    headPositions,
    tailPositions,
    beamPosition: [CAR_BEAM_OFFSET, 0.04, 0],
    beamRotationY: Math.PI / 2,
  });
  return { root, body, wheels, lightView };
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
  const simCars = createTrafficState(world.islandSeed, random).cars;
  const lights = createVehicleLights();
  const cars: CarView[] = [];
  for (const state of simCars) {
    const built = buildCar(world, lights);
    const view: CarView = {
      root: built.root,
      body: built.body,
      wheels: built.wheels,
      lights: built.lightView,
      state,
      wheelPhase: 0,
    };
    applyCarColor(world.materials, view);
    cars.push(view);
  }
  return { cars, lights };
}

function hideCar(car: CarView): void {
  car.root.visible = false;
  car.root.scale.setScalar(0);
}

function syncCarVisuals(world: FarmWorld, car: CarView): void {
  car.root.position.set(car.state.x, 0, getCarLaneZ(car.state.direction));
  car.root.rotation.y = car.state.direction > 0 ? 0 : Math.PI;
  for (const wheel of car.wheels) {
    wheel.rotation.x = Math.PI / 2 + car.wheelPhase;
  }
  applyCarColor(world.materials, car);
}

function syncCarScale(world: FarmWorld, car: CarView): void {
  const span = getCustomerRoadSpan(world.islandSeed);
  const progress = getCarEdgeProgress(car.state, span);
  car.root.visible = progress > 0;
  // Scale-in grows the real shadow with the model; no handoff, no pop.
  car.root.scale.setScalar(getEnterScale(progress));
}

/** Synchronizes views from the simulation's authoritative ambient car states. */
export function syncTraffic(
  world: FarmWorld,
  traffic: Traffic,
  gameState: GameState,
  nightness = 0,
): void {
  traffic.cars.forEach((car, index) => {
    const nextState = gameState.traffic.cars[index];
    if (!nextState) {
      hideCar(car);
      return;
    }
    // Integrate travel from the same state the truck collision checks consume.
    car.wheelPhase += (nextState.x - car.state.x) * nextState.direction * 2.4;
    car.state = nextState;
    car.root.visible = true;
    syncCarVisuals(world, car);
    syncCarScale(world, car);
    // The lamp swap is per-car (shared night materials); glows/beam fade with
    // the shared nightness blend so day traffic stays dark.
    syncVehicleLightView(car.lights, traffic.lights, nightness);
  });
}
