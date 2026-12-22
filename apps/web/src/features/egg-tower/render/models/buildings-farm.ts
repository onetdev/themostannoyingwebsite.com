import * as THREE from 'three';
import { FARM_LAYOUT, getWheatClumpPositions } from '../../game';
import { addMesh } from '../core/mesh';
import {
  createProgressBar,
  type ProgressBar,
  type ProgressBarState,
  updateWorldBar,
} from '../core/progress';
import type { FarmWorld } from '../core/world';
import { getCornModelAssets } from './corn-model';

export interface CornfieldView {
  /** Per-clump source positions. */
  clumps: { x: number; z: number }[];
  /** Mature plants (merged plant geometry, instanced per clump). */
  plants: THREE.InstancedMesh;
  /** Cut stubble left behind while a clump regrows. */
  stubble: THREE.InstancedMesh;
  /** Fill-up bar positioned over the clump the worker is hand-picking. */
  handPick: ProgressBar;
}

export interface SiloView {
  root: THREE.Group;
  /** Corn stack cobs; bound to the GLB `cornModel-*` nodes once mounted. */
  cornStack: THREE.Object3D[];
}

export interface DairyView {
  root: THREE.Group;
  /** Bound to the GLB `cow*` nodes once mounted. */
  cows: THREE.Object3D[];
  /** Bound to the GLB `milkCan*` nodes once mounted. */
  milkCans: THREE.Object3D[];
  /** Milking fill bar above the dairy pasture. */
  milkProgress: ProgressBar;
  /** Cheese/butter churn fill bar above the dairy pasture. */
  churnProgress: ProgressBar;
}

export interface BakerySmoke {
  /** Anchor group; mounted on the GLB `chimneySmoke` node. */
  anchor: THREE.Group;
  puffs: THREE.Group[];
}

export interface BakeryView {
  root: THREE.Group;
  /** Bound to the GLB `ovenGlow` mesh once mounted. */
  ovenGlow: THREE.Object3D;
  smoke: BakerySmoke;
  /** Flour milling fill bar above the bakery annex. */
  millProgress: ProgressBar;
  /** Bread baking fill bar above the bakery annex. */
  bakeProgress: ProgressBar;
}

const dummy = new THREE.Object3D();

interface InstanceSpec {
  mesh: THREE.InstancedMesh;
  index: number;
  position: [number, number, number];
  scale: [number, number, number];
  rotationY?: number;
}

function addInstance({
  mesh,
  index,
  position,
  scale,
  rotationY = 0,
}: InstanceSpec): void {
  dummy.position.set(...position);
  dummy.scale.set(...scale);
  dummy.rotation.set(0, rotationY, 0);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
  mesh.instanceMatrix.needsUpdate = true;
}

const CORNFIELD_PLANT_SCALE = 1.15;
/** Stubble is the same plant mesh scaled flat and forced visible when cut. */
const CORNFIELD_STUBBLE_SCALE = 0.16;

export function createCornfield(world: FarmWorld): CornfieldView {
  const { geometries, materials, scene } = world;
  const assets = getCornModelAssets(world);
  const positions = getWheatClumpPositions();
  const clumps = positions.map((p) => ({ x: p.x, z: p.z }));

  // Two plants per clump at a slight offset give the row a fuller silhouette.
  const plants = new THREE.InstancedMesh(
    assets.plantGeometry,
    assets.plantMaterial,
    clumps.length * 2,
  );
  plants.castShadow = true;
  plants.receiveShadow = true;
  const stubble = new THREE.InstancedMesh(
    geometries.cylinder,
    materials.cornSoil,
    clumps.length * 2,
  );
  stubble.castShadow = true;
  stubble.receiveShadow = true;
  scene.add(plants);
  scene.add(stubble);

  const handPickAnchor = new THREE.Group();
  scene.add(handPickAnchor);
  const handPick = createProgressBar(world, {
    parent: handPickAnchor,
    position: [0, 1.9, 0],
    width: 0.9,
    fillProgram: materials.star,
  });
  handPick.group.rotation.x = 0.7;

  clumps.forEach((clump, index) => {
    addInstance({
      mesh: plants,
      index: index * 2,
      position: [clump.x - 0.11, 0, clump.z + 0.04],
      scale: [
        CORNFIELD_PLANT_SCALE,
        CORNFIELD_PLANT_SCALE,
        CORNFIELD_PLANT_SCALE,
      ],
      rotationY: 0.4 + (index % 5) * 0.5,
    });
    addInstance({
      mesh: plants,
      index: index * 2 + 1,
      position: [clump.x + 0.13, 0, clump.z - 0.06],
      scale: [
        CORNFIELD_PLANT_SCALE * 0.85,
        CORNFIELD_PLANT_SCALE * 0.92,
        CORNFIELD_PLANT_SCALE * 0.85,
      ],
      rotationY: 2.1 + (index % 3) * 0.6,
    });
    addInstance({
      mesh: stubble,
      index: index * 2,
      position: [clump.x - 0.11, 0.14, clump.z + 0.04],
      scale: [0.09, 0.028, 0.09],
    });
    addInstance({
      mesh: stubble,
      index: index * 2 + 1,
      position: [clump.x + 0.13, 0.135, clump.z - 0.06],
      scale: [0.08, 0.027, 0.08],
    });
  });
  return { clumps, plants, stubble, handPick };
}

interface PlantSync {
  index: number;
  x: number;
  z: number;
  scale: number;
  rotationY: number;
  cut: boolean;
  elapsed: number;
}

function syncCornPlant(view: CornfieldView, plant: PlantSync): void {
  const { index, x, z, scale, rotationY, cut, elapsed } = plant;
  const size = scale * (cut ? CORNFIELD_STUBBLE_SCALE : 1);
  addInstance({
    mesh: view.plants,
    index,
    position: [x, cut ? -2.5 : 0, z],
    scale: [size, size, size],
    rotationY,
  });
  const stubbleHeight = cut
    ? 0.028 + Math.sin(elapsed * 2 + index) * 0.002
    : 0.001;
  addInstance({
    mesh: view.stubble,
    index,
    position: [x, cut ? 0.14 : -2, z],
    scale: [cut ? 0.09 : 0.001, stubbleHeight, cut ? 0.09 : 0.001],
  });
}

export function syncCornfield(
  view: CornfieldView,
  regrowTimers: readonly number[],
  elapsed: number,
  handPick: { ratio: number; target: number } | null = null,
): void {
  view.clumps.forEach((clump, clumpIndex) => {
    const cut = (regrowTimers[clumpIndex] ?? 0) > 0;
    const sway = cut ? 0 : Math.sin(elapsed * 1.8 + clump.x * 0.7) * 0.045;
    for (let plantIndex = 0; plantIndex < 2; plantIndex += 1) {
      const side = plantIndex === 0 ? -1 : 1;
      const scale = CORNFIELD_PLANT_SCALE * (plantIndex === 0 ? 1 : 0.85);
      syncCornPlant(view, {
        index: clumpIndex * 2 + plantIndex,
        x: clump.x + side * 0.12,
        z: clump.z - side * 0.05,
        scale,
        rotationY: sway + (plantIndex === 0 ? 0.4 : 2.1),
        cut,
        elapsed,
      });
    }
  });

  const target = handPick ? view.clumps[handPick.target] : undefined;
  if (!handPick || !target) {
    updateWorldBar(view.handPick, 0, 'fill', { state: 'idle' });
    return;
  }
  view.handPick.group.parent?.position.set(target.x, 0, target.z);
  updateWorldBar(view.handPick, handPick.ratio, 'fill', { elapsed });
}

export function createSilo(world: FarmWorld): SiloView {
  const root = new THREE.Group();
  root.position.set(FARM_LAYOUT.silo.x, 0, FARM_LAYOUT.silo.z);
  world.scene.add(root);
  root.visible = false;
  // The silo tank, ladder, tiers and corn pile are authored per level in
  // `silo-l1..l3.glb`. These empty placeholders are replaced by the GLB
  // `cornModel-*` nodes on mount so `syncSilo` can reveal cobs by stock.
  const cornStack: THREE.Object3D[] = [];
  for (let index = 0; index < 10; index += 1) {
    const cob = new THREE.Object3D();
    cob.name = `cornModel-${index}`;
    cob.visible = false;
    root.add(cob);
    cornStack.push(cob);
  }
  return { root, cornStack };
}

export function syncSilo(view: SiloView, built: boolean, wheat: number): void {
  view.root.visible = built;
  const shown = Math.min(view.cornStack.length, Math.ceil(wheat / 2));
  view.cornStack.forEach((cob, index) => {
    cob.visible = built && index < shown;
  });
}

export function createDairy(world: FarmWorld): DairyView {
  const { materials } = world;
  const root = new THREE.Group();
  root.position.set(FARM_LAYOUT.dairy.x, 0, FARM_LAYOUT.dairy.z);
  world.scene.add(root);
  root.visible = false;
  // The fenced pasture, shed, cows and milk cans are authored in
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
  const cows: THREE.Object3D[] = [];
  for (let index = 0; index < 2; index += 1) {
    const cow = new THREE.Object3D();
    cow.name = index === 0 ? 'cow' : `cow${String(index).padStart(3, '0')}`;
    root.add(cow);
    cows.push(cow);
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
  return { root, cows, milkCans, milkProgress, churnProgress };
}

export interface DairyBarStatuses {
  milk: { ratio: number; state: ProgressBarState };
  churn: { ratio: number; state: ProgressBarState };
}

export function syncDairy(
  view: DairyView,
  built: boolean,
  milk: number,
  elapsed: number,
): void {
  view.root.visible = built;
  view.milkCans.forEach((can, index) => {
    can.visible = built && index < Math.ceil(milk);
  });
  view.cows.forEach((cow, index) => {
    cow.rotation.y = Math.sin(elapsed * 0.7 + index * 2.1) * 0.12;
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

const BAKERY_SMOKE_OFFSET: [number, number, number] = [0.52, 1.55, -0.68];

function createBakerySmoke(world: FarmWorld, parent: THREE.Group): BakerySmoke {
  const anchor = new THREE.Group();
  anchor.position.set(...BAKERY_SMOKE_OFFSET);
  parent.add(anchor);
  const puffs: THREE.Group[] = [];
  for (let index = 0; index < 4; index += 1) {
    const puff = new THREE.Group();
    anchor.add(puff);
    addMesh(world.gl, {
      parent: puff,
      geometry: world.geometries.sphere,
      program: world.materials.smoke,
      position: [0, 0, 0],
      scale: [0.16, 0.16, 0.16],
    });
    puffs.push(puff);
  }
  return { anchor, puffs };
}

export function createBakery(world: FarmWorld): BakeryView {
  const { materials } = world;
  const root = new THREE.Group();
  root.position.set(FARM_LAYOUT.bakery.x, 0, FARM_LAYOUT.bakery.z);
  world.scene.add(root);
  root.visible = false;

  // Empty placeholder until `bakery.glb` mounts with its authored oven mesh.
  const ovenGlow = new THREE.Group();
  ovenGlow.name = 'ovenGlow';
  ovenGlow.position.set(0.52, 0.5, -0.68);
  ovenGlow.visible = false;
  root.add(ovenGlow);
  const smoke = createBakerySmoke(world, root);
  const millProgress = createProgressBar(world, {
    parent: root,
    position: [0, 2.36, 0],
    width: 1.0,
    fillProgram: materials.cornmeal,
  });
  const bakeProgress = createProgressBar(world, {
    parent: root,
    position: [0, 2.6, 0],
    width: 1.2,
    fillProgram: materials.cornbread,
  });
  return { root, ovenGlow, smoke, millProgress, bakeProgress };
}

export interface BakeryBarStatuses {
  mill: { ratio: number; state: ProgressBarState };
  bake: { ratio: number; state: ProgressBarState };
}

export function syncBakery(
  view: BakeryView,
  built: boolean,
  active: boolean,
  elapsed: number,
): void {
  view.root.visible = built;
  if (!built) {
    updateWorldBar(view.millProgress, 0, 'fill', { state: 'idle' });
    updateWorldBar(view.bakeProgress, 0, 'fill', { state: 'idle' });
    return;
  }
  view.ovenGlow.visible = active;
  const puffs = view.smoke.puffs;
  puffs.forEach((puff, index) => {
    puff.visible = active;
    if (!active) {
      return;
    }
    // Puffs are positioned relative to the GLB `chimneySmoke` anchor.
    const phase = (((elapsed * 0.4 + index / puffs.length) % 1) + 1) % 1;
    puff.position.set(
      Math.sin(phase * Math.PI * 2) * 0.12,
      phase * 1.0,
      Math.cos(phase * Math.PI * 2) * 0.08,
    );
    const scale = 0.14 + phase * 0.34;
    puff.scale.set(scale, scale, scale);
  });
}

/** Updates the bakery mill and bake bars from precomputed statuses. */
export function syncBakeryBars(
  view: BakeryView,
  built: boolean,
  bars: BakeryBarStatuses,
  elapsed: number,
): void {
  const statuses = built
    ? bars
    : {
        mill: { ratio: 0, state: 'idle' as const },
        bake: { ratio: 0, state: 'idle' as const },
      };
  updateWorldBar(view.millProgress, statuses.mill.ratio, 'fill', {
    elapsed,
    state: statuses.mill.state,
  });
  updateWorldBar(view.bakeProgress, statuses.bake.ratio, 'fill', {
    elapsed,
    state: statuses.bake.state,
  });
}
