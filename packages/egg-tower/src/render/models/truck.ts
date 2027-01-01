import * as THREE from 'three';
import { truckConfig } from '#/config';
import {
  type GameState,
  getPickupTruckLoad,
  getTruckManeuverEdgeProgress,
} from '#/game';
import {
  PICKUP_TRUCK_ARRIVAL_POINT,
  PICKUP_TRUCK_GATE_Z,
} from '#/game/progression';
import { getEnterScale } from '#/render/core/enter-scale';
import { addMesh } from '#/render/core/mesh';
import {
  createProgressBar,
  createWorldBar,
  type ProgressBar,
  updateProgressBar,
  updateWorldBar,
} from '#/render/core/progress';
import {
  createVehicleLights,
  type VehicleLights,
} from '#/render/core/vehicle-lights';
import type { FarmWorld } from '#/render/core/world';
import { createEggStack, type EggStack } from './egg-stack';
import {
  createVehicleLightView,
  syncVehicleLightBob,
  syncVehicleLightView,
  type VehicleLightView,
} from './vehicle-lights-view';

/**
 * Pickup truck that approaches on the main road, stops past the gate, reverses
 * in through the gate and parks on the tiles directly north of the south fence
 * with its cab facing the road (+Z). It waits for the worker to load bulk eggs
 * into its bed, then exits forward turning left (east) down the road.
 */

const WHEEL_RADIUS = 0.24;
const BED_CAPACITY_SLOTS = 8;
const BED_OFFSET: [number, number, number] = [0, 0.86, -0.5];

export interface TruckView {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  /** Loaded-egg pile hidden in the bed until eggs are loaded. */
  loadStack: EggStack;
  body: THREE.Group;
  progress: ProgressBar;
  /** Departure countdown bar stacked beneath the load bar. */
  departure: ProgressBar;
  visible: boolean;
  lights: VehicleLightView;
  lightRig: VehicleLights;
}

function addWheel(
  world: FarmWorld,
  parent: THREE.Group,
  x: number,
  z: number,
): THREE.Mesh {
  const { gl, geometries, materials } = world;
  const wheel = addMesh(gl, {
    parent,
    geometry: geometries.cylinder,
    program: materials.tire,
    position: [x, WHEEL_RADIUS, z],
    scale: [WHEEL_RADIUS * 2, 0.16, WHEEL_RADIUS * 2],
  });
  wheel.rotation.z = Math.PI / 2;
  return wheel;
}

export function createTruckView(world: FarmWorld): TruckView {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  root.visible = false;
  world.scene.add(root);

  const body = new THREE.Group();
  root.add(body);

  // Chassis and bed floor (model front is +Z; the parked truck faces the road
  // so the cab sits at the gate side and the bed faces the farm).
  addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.carDark,
    position: [0, 0.34, 0],
    scale: [1.25, 0.16, 2.5],
  });
  // Bed walls.
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: body,
      geometry: geometries.box,
      program: materials.carWhite,
      position: [side * 0.6, 0.56, -0.35],
      scale: [0.08, 0.34, 1.7],
    });
    addMesh(gl, {
      parent: body,
      geometry: geometries.box,
      program: materials.carWhite,
      position: [side * 0.6, 0.56, -1.18],
      scale: [0.08, 0.34, 0.08],
    });
  }
  addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.carWhite,
    position: [0, 0.56, -1.2],
    scale: [1.26, 0.34, 0.08],
  });
  addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.carWhite,
    position: [0, 0.44, -0.35],
    scale: [1.16, 0.08, 1.68],
  });
  // Cab with windshield.
  addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.carYellow,
    position: [0, 0.66, 0.82],
    scale: [1.2, 0.6, 0.9],
  });
  addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.carGlass,
    position: [0, 0.82, 1.2],
    scale: [1.0, 0.3, 0.06],
  });
  const headlamps: THREE.Mesh[] = [];
  const taillamps: THREE.Mesh[] = [];
  const headPositions: [number, number, number][] = [];
  const tailPositions: [number, number, number][] = [];
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: body,
      geometry: geometries.box,
      program: materials.carGlass,
      position: [side * 0.61, 0.8, 0.82],
      scale: [0.04, 0.26, 0.6],
    });
    headlamps.push(
      addMesh(gl, {
        parent: body,
        geometry: geometries.box,
        program: materials.headlight,
        position: [side * 0.36, 0.46, 1.3],
        scale: [0.18, 0.1, 0.05],
      }),
    );
    headPositions.push([side * 0.36, 0.46, 1.3]);
    taillamps.push(
      addMesh(gl, {
        parent: body,
        geometry: geometries.box,
        program: materials.taillight,
        position: [side * 0.5, 0.5, -1.27],
        scale: [0.12, 0.1, 0.04],
      }),
    );
    tailPositions.push([side * 0.5, 0.5, -1.27]);
  }
  // Roof light bar.
  addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.star,
    position: [0, 1.02, 0.78],
    scale: [0.5, 0.08, 0.12],
  });

  const wheels: THREE.Mesh[] = [];
  for (const z of [0.78, -0.78]) {
    wheels.push(addWheel(world, root, 0.63, z));
    wheels.push(addWheel(world, root, -0.63, z));
  }

  const loadStack = createEggStack(gl, {
    parent: root,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: BED_OFFSET,
    maxVisible: BED_CAPACITY_SLOTS,
    layout: 'grid',
  });

  const progress = createProgressBar(world, {
    parent: root,
    position: [0, 1.5, 0],
    width: 1.2,
    fillProgram: materials.star,
  });
  progress.group.rotation.x = 0.7;

  const departure = createWorldBar(world, {
    parent: root,
    position: [0, 1.34, 0],
    width: 1.05,
    fillProgram: materials.star,
  });
  departure.group.rotation.x = 0.7;

  // The truck model front is local +Z (the cab and headlamps sit at +Z).
  const lightRig = createVehicleLights();
  const lights = createVehicleLightView(world, root, lightRig, {
    headlamps,
    taillamps,
    headPositions,
    tailPositions,
    forward: [0, 1],
    // Truck bed/cab width (scale 1.25 on the width axis).
    bodyHalfWidth: 0.58,
  });

  return {
    root,
    wheels,
    loadStack,
    body,
    progress,
    departure,
    visible: false,
    lights,
    lightRig,
  };
}

function smoothstep(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

function isTruckDriving(truck: GameState['truck']): boolean {
  return truck.phase === 'arriving' || truck.phase === 'leaving';
}

/** Applies the driving wheel spin / suspension bob or the parked load sag. */
function syncTruckBody(view: TruckView, state: GameState, loadRatio: number) {
  const truck = state.truck;
  if (!isTruckDriving(truck)) {
    view.body.position.y = -0.03 * loadRatio;
    syncVehicleLightBob(view.lights, view.body.position.y);
    return;
  }
  const reversing = truck.phase === 'arriving' && truck.routeLeg === 'reverse';
  const spin = (reversing ? -1 : 1) * state.elapsed * 14;
  for (const wheel of view.wheels) {
    wheel.rotation.x = spin;
  }
  view.body.position.y = Math.sin(state.elapsed * 16) * 0.015;
  syncVehicleLightBob(view.lights, view.body.position.y);
}

export function syncTruck(
  view: TruckView,
  state: GameState,
  nightness = 0,
): void {
  const truck = state.truck;
  const show = truck.phase !== 'away';
  view.root.visible = show;
  view.visible = show;
  if (!show) {
    return;
  }
  view.root.position.set(truck.x, 0, truck.z);
  // Model front is +Z; rotation.y follows the simulated cab heading (reverse
  // legs steer `facing` opposite to travel, exit turns left toward +X).
  view.root.rotation.y = truck.facing;
  const progress = getTruckManeuverEdgeProgress(truck, state.islandSeed);
  view.root.visible = progress > 0;
  view.visible = view.root.visible;

  // Subtle suspension bob + wheel spin while driving (wheels reverse in reverse).
  const load = getPickupTruckLoad(truck);
  const loadRatio = Math.min(1, load / truckConfig.capacity);
  syncTruckBody(view, state, loadRatio);

  const visibleEggs = Math.ceil(loadRatio * BED_CAPACITY_SLOTS);
  view.loadStack.items.forEach((item, index) => {
    item.visible = index < visibleEggs;
    item.scale.set(0.28, 0.36, 0.28);
  });

  // Scale-in grows the real shadow with the model; no handoff, no pop.
  view.root.scale.setScalar(getEnterScale(progress));
  // Headlights only while the truck is moving; parked/loading is dark.
  syncVehicleLightView(
    view.lights,
    view.lightRig,
    nightness,
    isTruckDriving(truck),
  );

  // Loading progress bar appears while parked/loading; flashes full as the
  // bed fills up before the truck drives off. A departure countdown bar drains
  // directly beneath it over truckConfig.maxWaitSeconds, turning amber then
  // red as the window closes.
  const loading = truck.phase === 'parked' || truck.phase === 'loading';
  if (!loading) {
    updateProgressBar(view.progress, 0, { state: 'idle' });
    updateWorldBar(view.departure, 0, 'drain', { state: 'idle' });
    return;
  }
  const isFull = loadRatio >= 0.999;
  updateProgressBar(view.progress, loadRatio, {
    elapsed: state.elapsed,
    state: isFull ? 'full' : loadRatio > 0 ? 'progress' : 'idle',
  });
  const waited =
    truck.phase === 'loading'
      ? Math.max(0, truck.phaseTimer / truckConfig.maxWaitSeconds)
      : 0;
  updateWorldBar(view.departure, waited, 'drain', {
    elapsed: state.elapsed,
  });
}

/** True while the gate should be open (truck arriving, parked or leaving). */
export function getGateOpenAmount(state: GameState): number {
  const truck = state.truck;
  if (truck.phase === 'away') {
    return 0;
  }
  if (truck.phase === 'parked' || truck.phase === 'loading') {
    return 1;
  }
  // The leaves swing open as the truck nears the gate opening in 2D and close
  // again once it has driven clear (2D distance keeps them from staying open
  // while the truck is far east/west on the main road).
  const distance = Math.hypot(
    truck.x - PICKUP_TRUCK_ARRIVAL_POINT.x,
    truck.z - PICKUP_TRUCK_GATE_Z,
  );
  if (distance < truckConfig.gateOpenDistance) {
    return 1;
  }
  const fade =
    (distance - truckConfig.gateOpenDistance) / truckConfig.gateFadeDistance;
  return smoothstep(1 - Math.min(1, Math.max(0, fade)));
}
