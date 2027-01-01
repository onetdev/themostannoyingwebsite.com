import * as THREE from 'three';
import { trafficConfig } from '#/config';
import { getCarLaneZ, getTrafficRoadSpan } from '#/game/sim/traffic-lanes';
import type { CarState, GameState, RoadSpan } from '#/game/types';
import { getCarEdgeProgress, getEnterScale } from '#/render/core/enter-scale';
import type { ColorKey, Materials } from '#/render/core/materials';
import { addMesh } from '#/render/core/mesh';
import {
  createVehicleLights,
  type VehicleLights,
} from '#/render/core/vehicle-lights';
import type { FarmWorld } from '#/render/core/world';
import {
  createVehicleLightView,
  syncVehicleLightBob,
  syncVehicleLightView,
  type VehicleLightView,
} from './vehicle-lights-view';

export interface CarView {
  root: THREE.Group;
  /** Chassis group that the idle bop nudges (wheels and light pools stay put). */
  body: THREE.Group;
  bodyPaint: THREE.Mesh;
  state: CarState;
  /** False until the first simulation state has been bound. */
  hasState: boolean;
  /** Last applied palette index so material swaps only happen on reroll. */
  colorIndex: number;
  wheels: THREE.Object3D[];
  wheelPhase: number;
  /** Per-car phase offset so the idle bop never runs in lockstep. */
  bobPhase: number;
  lights: VehicleLightView;
}

export interface Traffic {
  cars: CarView[];
  lights: VehicleLights;
}

/** Visual upscale of the ambient car model to match the wider 2+2 road. */
const CAR_MODEL_SCALE = 1.3;

const CAR_COLOR_KEYS: readonly ColorKey[] = [
  'carRed',
  'carBlue',
  'carYellow',
  'carGreen',
  'carWhite',
];

function buildCar(
  world: FarmWorld,
  lights: VehicleLights,
): {
  root: THREE.Group;
  body: THREE.Group;
  bodyPaint: THREE.Mesh;
  wheels: THREE.Object3D[];
  lightView: VehicleLightView;
} {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  world.scene.add(root);
  // Model group carries the 1.3x upscale for the wider road; the chassis group
  // inside it gets the idle bop so body, glass and lamps move together while
  // wheels and road light pools stay grounded.
  const model = new THREE.Group();
  model.scale.setScalar(CAR_MODEL_SCALE);
  root.add(model);
  const body = new THREE.Group();
  model.add(body);

  const bodyPaint = addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.carRed,
    position: [0, 0.36, 0],
    scale: [1.6, 0.36, 0.82],
  });
  addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.carRed,
    position: [-0.1, 0.64, 0],
    scale: [0.86, 0.3, 0.74],
  });
  addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.carGlass,
    position: [0.34, 0.63, 0],
    scale: [0.3, 0.2, 0.76],
  });
  addMesh(gl, {
    parent: body,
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
        parent: body,
        geometry: geometries.box,
        program: materials.headlight,
        position: [0.81, 0.38, side * 0.26],
        scale: [0.05, 0.12, 0.16],
      }),
    );
    headPositions.push([0.81, 0.38, side * 0.26]);
    taillamps.push(
      addMesh(gl, {
        parent: body,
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
        parent: model,
        geometry: geometries.cylinder,
        program: materials.tire,
        position: [x, 0.17, z],
        scale: [0.34, 0.14, 0.34],
      });
      wheel.rotation.x = Math.PI / 2;
      wheels.push(wheel);
    }
  }

  const lightView = createVehicleLightView(world, model, lights, {
    headlamps,
    taillamps,
    headPositions,
    tailPositions,
    // Car model front is local +X.
    forward: [1, 0],
    // Body width (scale 0.82 on the width axis): the beam starts almost as
    // wide as the car instead of tapering to a point.
    bodyHalfWidth: 0.38,
  });
  return { root, body, bodyPaint, wheels, lightView };
}

function applyCarColor(materials: Materials, car: CarView): void {
  const colorIndex = car.state.colorIndex;
  if (car.colorIndex === colorIndex) {
    return;
  }
  car.colorIndex = colorIndex;
  const colorKey =
    CAR_COLOR_KEYS[colorIndex % CAR_COLOR_KEYS.length] ?? 'carRed';
  car.bodyPaint.material = materials[colorKey];
}

/** Builds one view per simulated pool slot; state is bound on first sync. */
export function createTraffic(world: FarmWorld): Traffic {
  const lights = createVehicleLights();
  const cars: CarView[] = [];
  for (let index = 0; index < trafficConfig.carPoolSize; index += 1) {
    const built = buildCar(world, lights);
    const view: CarView = {
      root: built.root,
      body: built.body,
      bodyPaint: built.bodyPaint,
      wheels: built.wheels,
      lights: built.lightView,
      state: {
        x: 0,
        direction: 1,
        speed: trafficConfig.speed,
        delay: 0,
        colorIndex: 0,
      },
      hasState: false,
      colorIndex: -1,
      wheelPhase: 0,
      bobPhase: index * 1.7,
    };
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

/**
 * Subtle chassis bop so queued/idle cars never look frozen: a small vertical
 * sine driven by the deterministic simulation clock with a per-car phase.
 */
function syncCarBob(car: CarView, elapsed: number): void {
  const bob = Math.sin(elapsed * 11 + car.bobPhase) * 0.018;
  const roll = Math.sin(elapsed * 7 + car.bobPhase * 0.5) * 0.012;
  car.body.position.y = bob;
  car.body.rotation.x = roll;
  // The lights ride with the bop so the projection stays attached to the car.
  syncVehicleLightBob(car.lights, bob);
}

function syncCarScale(span: RoadSpan, car: CarView): void {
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
  const span = getTrafficRoadSpan(world.islandSeed);
  traffic.cars.forEach((car, index) => {
    const nextState = gameState.traffic.cars[index];
    if (!nextState) {
      hideCar(car);
      return;
    }
    // Integrate travel from the same state the truck collision checks consume.
    if (car.hasState) {
      car.wheelPhase += (nextState.x - car.state.x) * nextState.direction * 2.4;
    }
    car.hasState = true;
    car.state = nextState;
    car.root.visible = true;
    syncCarVisuals(world, car);
    syncCarBob(car, gameState.elapsed);
    syncCarScale(span, car);
    // The lamp swap is per-car (shared night materials); glows/beam fade with
    // the shared nightness blend so day traffic stays dark.
    syncVehicleLightView(car.lights, traffic.lights, nightness);
  });
}
