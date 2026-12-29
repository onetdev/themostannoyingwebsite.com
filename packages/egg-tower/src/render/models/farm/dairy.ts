import * as THREE from 'three';
import { buildingsConfig } from '#/config';
import { FARM_LAYOUT } from '#/game/layout/positions';
import { addMesh } from '#/render/core/mesh';
import {
  createProgressBar,
  type ProgressBar,
  type ProgressBarState,
  updateWorldBar,
} from '#/render/core/progress';
import type { FarmWorld } from '#/render/core/world';

export interface DairyView {
  root: THREE.Group;
  cows: THREE.Object3D[];
  extraCows: THREE.Object3D[];
  placeholders: THREE.Object3D[];
  milkCans: THREE.Object3D[];
  milkProgress: ProgressBar;
  churnProgress: ProgressBar;
}

function createPlaceholderCow(world: FarmWorld, name: string): THREE.Group {
  const { gl, geometries, materials } = world;
  const cow = new THREE.Group();
  cow.name = name;
  // Simple low-poly dairy cow for the placeholder slots beyond the authored
  // GLB cow nodes: cream body, dark patches, head, legs and tail.
  addMesh(gl, {
    parent: cow,
    geometry: geometries.sphere,
    program: materials.chicken,
    position: [0, 0.46, 0],
    scale: [0.62, 0.42, 0.38],
  });
  addMesh(gl, {
    parent: cow,
    geometry: geometries.sphere,
    program: materials.barnWindow,
    position: [-0.14, 0.5, 0.13],
    scale: [0.24, 0.2, 0.16],
  });
  addMesh(gl, {
    parent: cow,
    geometry: geometries.sphere,
    program: materials.barnWindow,
    position: [0.18, 0.42, -0.1],
    scale: [0.18, 0.16, 0.14],
  });
  addMesh(gl, {
    parent: cow,
    geometry: geometries.sphere,
    program: materials.barnTrim,
    position: [0, 0.58, 0.38],
    scale: [0.3, 0.28, 0.3],
  });
  addMesh(gl, {
    parent: cow,
    geometry: geometries.box,
    program: materials.chickenBeak,
    position: [0, 0.5, 0.54],
    scale: [0.2, 0.14, 0.14],
  });
  for (const side of [-1, 1]) {
    for (const depth of [-1, 1]) {
      addMesh(gl, {
        parent: cow,
        geometry: geometries.box,
        program: materials.barnWindow,
        position: [side * 0.2, 0.16, depth * 0.22],
        scale: [0.1, 0.32, 0.1],
      });
    }
    addMesh(gl, {
      parent: cow,
      geometry: geometries.box,
      program: materials.barnTrim,
      position: [side * 0.1, 0.72, 0.36],
      scale: [0.06, 0.14, 0.06],
    });
  }
  addMesh(gl, {
    parent: cow,
    geometry: geometries.cylinder,
    program: materials.barnWindow,
    position: [0, 0.44, -0.36],
    scale: [0.05, 0.42, 0.05],
  });
  return cow;
}

const GLB_COW_SLOTS = 2;
function cowSlotAt(
  index: number,
  fallback: [number, number],
): [number, number] {
  const slot = buildingsConfig.dairy.cowSlots[index];
  if (!slot) {
    return fallback;
  }
  return [slot[0] ?? fallback[0], slot[1] ?? fallback[1]];
}

function createDairyCow(
  world: FarmWorld,
  name: string,
  position: [number, number],
): THREE.Group {
  const cow = createPlaceholderCow(world, name);
  cow.position.set(position[0], 0, position[1]);
  cow.visible = false;
  return cow;
}

export function createDairy(world: FarmWorld): DairyView {
  const { materials } = world;
  const root = new THREE.Group();
  root.position.set(FARM_LAYOUT.dairy.x, 0, FARM_LAYOUT.dairy.z);
  world.scene.add(root);
  root.visible = false;
  // The fenced cattle-area yard, cows and milk cans (the `dairy` state/building
  // name is legacy; display copy reads "cattle area") are authored in
  // `dairy-l1..l3.glb`; placeholders are rebound to the GLB nodes on mount.
  const milkCans: THREE.Object3D[] = [];
  for (let index = 0; index < 3; index += 1) {
    const can = new THREE.Object3D();
    can.name =
      index === 0 ? 'milkCan' : `milkCan${String(index).padStart(3, '0')}`;
    can.visible = false;
    root.add(can);
    milkCans.push(can);
  }
  // The GLB carries two authored cows, so the base slots match its node
  // names. Higher state-driven counts use these procedural placeholder cows
  // (room for buildingsConfig.dairy.maxCows total) until the final 5×4 pasture GLB ships.
  const cows: THREE.Object3D[] = [];
  for (let index = 0; index < GLB_COW_SLOTS; index += 1) {
    const name = index === 0 ? 'cow' : `cow${String(index).padStart(3, '0')}`;
    const cow = createDairyCow(world, name, cowSlotAt(index, [0, 0.35]));
    root.add(cow);
    cows.push(cow);
  }
  const extraCows: THREE.Object3D[] = [];
  for (
    let index = 0;
    index < Math.max(0, buildingsConfig.dairy.maxCows - GLB_COW_SLOTS);
    index += 1
  ) {
    const name = `cow${String(GLB_COW_SLOTS + index).padStart(3, '0')}`;
    const cow = createDairyCow(
      world,
      name,
      cowSlotAt(GLB_COW_SLOTS + index, [0, 0.95]),
    );
    root.add(cow);
    extraCows.push(cow);
  }
  const milkProgress = createProgressBar(world, {
    parent: root,
    position: [0, 2.5, 0],
    width: 1.2,
    fillProgram: materials.milk,
  });
  const churnProgress = createProgressBar(world, {
    parent: root,
    position: [0, 2.28, 0],
    width: 1.0,
    fillProgram: materials.butter,
  });
  return {
    root,
    cows,
    extraCows,
    placeholders: [...cows, ...extraCows],
    milkCans,
    milkProgress,
    churnProgress,
  };
}

export interface DairyBarStatuses {
  milk: { ratio: number; state: ProgressBarState };
  churn: { ratio: number; state: ProgressBarState };
}

export interface DairySyncState {
  built: boolean;
  cows: number;
  milk: number;
  elapsed: number;
  /** Active UFO abduction: which cow slot is lifting and how far (0..1). */
  abduction?: { cowIndex: number; lift: number } | null;
}

const COW_ABDUCTION_HEIGHT = 3.4;

/** Resting local Y for a cow node (remembered before any abduction lift). */
function readBaseY(cow: THREE.Object3D): number {
  const stored = cow.userData.eggTowerBaseY as number | undefined;
  if (stored !== undefined) {
    return stored;
  }
  cow.userData.eggTowerBaseY = cow.position.y;
  return cow.position.y;
}

function applyCowAbduction(
  cow: THREE.Object3D,
  elapsed: number,
  rawLift: number,
): void {
  const baseY = readBaseY(cow);
  if (rawLift <= 0) {
    cow.position.y = baseY;
    cow.rotation.z = 0;
    cow.scale.set(1, 1, 1);
    return;
  }
  const lift = Math.max(0, Math.min(1, rawLift));
  // Rise out of the slot toward the beam's top with a wobble.
  cow.position.y = baseY + lift * COW_ABDUCTION_HEIGHT;
  cow.rotation.y += Math.sin(elapsed * 18) * 0.4 * lift;
  cow.rotation.z = Math.sin(elapsed * 13) * 0.35 * lift;
  const scale = 1 - 0.25 * lift;
  cow.scale.set(scale, scale, scale);
}

export function syncDairy(view: DairyView, state: DairySyncState): void {
  const { built, milk, elapsed, cows } = state;
  view.root.visible = built;
  const visibleCans = Math.min(
    view.milkCans.length,
    Math.max(0, Math.ceil(milk)),
  );
  view.milkCans.forEach((can, index) => {
    can.visible = built && index < visibleCans;
  });
  // GLB binding replaces `cows` with the authored nodes; append the
  // procedural extras so state-driven counts above the GLB node count show.
  const slots: THREE.Object3D[] = [];
  for (const cow of view.cows) {
    if (!slots.includes(cow)) {
      slots.push(cow);
    }
  }
  for (const cow of view.extraCows) {
    if (!slots.includes(cow)) {
      slots.push(cow);
    }
  }
  const cowLimit = Math.min(
    buildingsConfig.dairy.maxCows,
    Math.max(0, Math.floor(cows)),
  );
  const active = new Set(slots.slice(0, cowLimit));
  for (const placeholder of view.placeholders) {
    if (!active.has(placeholder)) {
      placeholder.visible = false;
    }
  }
  const abduction = state.abduction ?? null;
  slots.forEach((cow, index) => {
    cow.visible = built && index < cowLimit;
    if (!cow.visible) {
      return;
    }
    cow.rotation.y = Math.sin(elapsed * 0.7 + index * 2.1) * 0.12;
    applyCowAbduction(
      cow,
      elapsed,
      abduction && abduction.cowIndex === index ? abduction.lift : 0,
    );
  });
  if (!built) {
    updateWorldBar(view.milkProgress, 0, 'fill', { state: 'idle' });
    updateWorldBar(view.churnProgress, 0, 'fill', { state: 'idle' });
  }
}

/** Updates the dairy milking and churn bars from precomputed statuses. */
export function syncDairyBars(
  view: DairyView,
  built: boolean,
  bars: DairyBarStatuses,
  elapsed: number,
): void {
  const statuses = built
    ? bars
    : {
        milk: { ratio: 0, state: 'idle' as const },
        churn: { ratio: 0, state: 'idle' as const },
      };
  updateWorldBar(view.milkProgress, statuses.milk.ratio, 'fill', {
    elapsed,
    state: statuses.milk.state,
  });
  updateWorldBar(view.churnProgress, statuses.churn.ratio, 'fill', {
    elapsed,
    state: statuses.churn.state,
  });
}

const _BAKERY_SMOKE_OFFSET: [number, number, number] = [0.52, 1.55, -0.68];
