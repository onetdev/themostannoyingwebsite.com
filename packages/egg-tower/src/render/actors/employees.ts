import * as THREE from 'three';
import {
  type DogGoal,
  type DogState,
  type EmployeeGoal,
  type EmployeeState,
  type GameState,
  isDogActive,
  isEmployeeActive,
} from '#/game';
import { AUTOMATION_ORDER, type AutomationId } from '#/game/progression';
import { addMesh } from '#/render/core/mesh';
import type { FarmWorld } from '#/render/core/world';
import { createEggStack, type EggStack } from '#/render/models/egg-stack';
import { getEggSlotPosition } from '#/render/models/egg-stack-layout';
import {
  animateFigure,
  createFigureRig,
  type FigureRig,
} from '#/render/models/figures';

/** Actor shape: humanoid crew, tracked machine, decorative cat or dog. */
export type EmployeeActorKind = 'humanoid' | 'machine' | 'cat' | 'dog';

/** Procedural cat parts animated by `applyCatPose`. */
export interface CatParts {
  /** Hip pivot: posture, crouch and bob are applied here. */
  body: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  /** Front-left, front-right, back-left, back-right leg pivots. */
  legs: THREE.Object3D[];
}

/** Procedural dog parts use the same rig shape as the cat. */
export type DogParts = CatParts;

export interface EmployeeView {
  id: AutomationId;
  group: THREE.Group;
  rig: FigureRig;
  carried: EggStack;
  kind: EmployeeActorKind;
  /** Material for fresh carried goods when the role carries non-egg stock. */
  carryMaterial?: THREE.Material;
  /** Procedural cat parts; only set for the decorative `cat` role. */
  cat?: CatParts;
  /** Procedural dog parts; only set for the one-time dog purchase. */
  dog?: DogParts;
}

export interface EmployeeViews {
  /** One view per simulated id (every hire plus the harvester machine). */
  views: Record<AutomationId, EmployeeView>;
  /** The farm dog, visible only after its one-time purchase. */
  dog: EmployeeView;
}

/** Every id the sim steps: the hired crew, the cat and the harvester. */
const SIMULATED_ORDER: readonly AutomationId[] = [
  ...AUTOMATION_ORDER,
  'harvester',
];

/**
 * Employees are authored GLB figures (`employee-l1..l5` by role order plus
 * `harvester`); the TS side only supplies the runtime root, a placeholder rig
 * until the GLB mounts, and the carried stack anchored on the GLB `carry`
 * node. The cat is procedural, so it never mounts a GLB.
 */
function createEmployeeView(world: FarmWorld, id: AutomationId): EmployeeView {
  const { gl, geometries, materials } = world;
  const group = new THREE.Group();
  world.scene.add(group);
  group.visible = false;
  const rig = createFigureRig(group);
  const carried = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: [0, 1.96, 0],
    maxVisible: 6,
    layout: 'tower',
  });
  carried.items.forEach((item) => {
    item.scale.set(0.25, 0.33, 0.25);
  });
  return { id, group, rig, carried, kind: 'humanoid' };
}

/**
 * Caretaker: the shared humanoid figure (authored as `employee-l5`, its own
 * uniform colour) carrying symbolic wheat sheaves to the animal gates.
 */
function createFeederView(world: FarmWorld): EmployeeView {
  const view = createEmployeeView(world, 'feeder');
  // Wheat rides the same head stack as eggs, tinted with the sheaf material.
  view.carried.items.forEach((item) => {
    item.material = world.materials.corn;
  });
  return { ...view, carryMaterial: world.materials.corn };
}

/**
 * Small tracked harvester machine authored as `harvester.glb`. Uses the
 * shared figure rig as an inert placeholder so the animation code stays
 * uniform; the `machine` kind skips limb swings during sync.
 */
function createHarvesterView(world: FarmWorld): EmployeeView {
  const { gl, geometries, materials } = world;
  const group = new THREE.Group();
  world.scene.add(group);
  group.visible = false;
  const carried = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: [0, 1.16, 0],
    maxVisible: 6,
    layout: 'tower',
  });
  carried.items.forEach((item) => {
    item.scale.set(0.25, 0.33, 0.25);
    // Harvester carries wheat sheaves, so colour every slot with the wheat
    // tint while keeping the same stack layout as humanoid roles.
    item.material = materials.corn;
  });
  const rig = createFigureRig(group);
  return {
    id: 'harvester',
    group,
    rig,
    carried,
    kind: 'machine',
    carryMaterial: materials.corn,
  };
}

/**
 * Decorative cat: a small low-poly ginger tabby built from the farm's shared
 * box/sphere/cylinder primitives. It has no carried stack (it interacts with
 * nothing) and switches between stand, walk, sprint and sit poses.
 */
function createCatView(world: FarmWorld): EmployeeView {
  const { gl, geometries, materials } = world;
  const group = new THREE.Group();
  world.scene.add(group);
  group.visible = false;
  const rig = createFigureRig(group);
  const carried = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: [0, 1.96, 0],
    maxVisible: 0,
    layout: 'tower',
  });

  const body = new THREE.Group();
  body.position.set(0, 0.3, 0);
  group.add(body);

  // Torso, pale chest ruff and haunches.
  addMesh(gl, {
    parent: body,
    geometry: geometries.sphere,
    program: materials.barnRoof,
    position: [0, 0, -0.02],
    scale: [0.3, 0.26, 0.62],
  });
  addMesh(gl, {
    parent: body,
    geometry: geometries.sphere,
    program: materials.duck,
    position: [0, -0.04, 0.16],
    scale: [0.22, 0.2, 0.3],
  });
  addMesh(gl, {
    parent: body,
    geometry: geometries.sphere,
    program: materials.barnRoof,
    position: [0, 0.03, -0.26],
    scale: [0.33, 0.3, 0.3],
  });

  // Head with muzzle, eyes and two triangular ears.
  const head = new THREE.Group();
  head.position.set(0, 0.16, 0.34);
  body.add(head);
  addMesh(gl, {
    parent: head,
    geometry: geometries.sphere,
    program: materials.barnRoof,
    position: [0, 0, 0],
    scale: [0.26, 0.24, 0.24],
  });
  addMesh(gl, {
    parent: head,
    geometry: geometries.sphere,
    program: materials.duck,
    position: [0, -0.04, 0.11],
    scale: [0.16, 0.12, 0.12],
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: head,
      geometry: geometries.sphere,
      program: materials.tire,
      position: [side * 0.07, 0.03, 0.1],
      scale: [0.05, 0.05, 0.04],
    });
    addMesh(gl, {
      parent: head,
      geometry: geometries.box,
      program: materials.barnRoofDark,
      position: [side * 0.09, 0.16, -0.01],
      scale: [0.12, 0.16, 0.06],
      rotationY: side * 0.2,
    });
  }

  // Tail pivots at the rump; the segment itself lies back along -Z.
  const tail = new THREE.Group();
  tail.position.set(0, 0.06, -0.34);
  body.add(tail);
  const tailSegment = addMesh(gl, {
    parent: tail,
    geometry: geometries.cylinder,
    program: materials.barnRoofDark,
    position: [0, 0.02, -0.16],
    scale: [0.08, 0.4, 0.08],
  });
  tailSegment.rotation.x = Math.PI / 2;

  // Four legs pivot at the hips so the walk cycle can swing them.
  const legs: THREE.Object3D[] = [];
  for (const [x, z] of [
    [-0.12, 0.22],
    [0.12, 0.22],
    [-0.12, -0.18],
    [0.12, -0.18],
  ] as const) {
    const leg = new THREE.Group();
    leg.position.set(x, -0.02, z);
    body.add(leg);
    addMesh(gl, {
      parent: leg,
      geometry: geometries.box,
      program: materials.duck,
      position: [0, -0.14, 0],
      scale: [0.09, 0.28, 0.09],
    });
    legs.push(leg);
  }

  return {
    id: 'cat',
    group,
    rig,
    carried,
    kind: 'cat',
    cat: { body, head, tail, legs },
  };
}

/**
 * The farm dog: a slightly larger low-poly shepherd built from the same
 * box/sphere/cylinder primitives as the cat. Visible only once bought.
 */
function createDogView(world: FarmWorld): EmployeeView {
  const { gl, geometries, materials } = world;
  const group = new THREE.Group();
  world.scene.add(group);
  group.visible = false;
  const rig = createFigureRig(group);
  const carried = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: [0, 1.96, 0],
    maxVisible: 0,
    layout: 'tower',
  });

  const body = new THREE.Group();
  body.position.set(0, 0.38, 0);
  group.add(body);
  // Torso, pale chest and haunches (a touch larger than the cat).
  addMesh(gl, {
    parent: body,
    geometry: geometries.sphere,
    program: materials.weasel,
    position: [0, 0, -0.02],
    scale: [0.36, 0.32, 0.76],
  });
  addMesh(gl, {
    parent: body,
    geometry: geometries.sphere,
    program: materials.coopPlank,
    position: [0, -0.04, 0.2],
    scale: [0.24, 0.22, 0.34],
  });
  addMesh(gl, {
    parent: body,
    geometry: geometries.sphere,
    program: materials.weasel,
    position: [0, 0.04, -0.32],
    scale: [0.38, 0.36, 0.36],
  });

  // Head with muzzle, eyes and two fold-down ears.
  const head = new THREE.Group();
  head.position.set(0, 0.2, 0.42);
  body.add(head);
  addMesh(gl, {
    parent: head,
    geometry: geometries.sphere,
    program: materials.weasel,
    position: [0, 0, 0],
    scale: [0.3, 0.28, 0.28],
  });
  addMesh(gl, {
    parent: head,
    geometry: geometries.sphere,
    program: materials.coopPlank,
    position: [0, -0.05, 0.14],
    scale: [0.18, 0.14, 0.14],
  });
  addMesh(gl, {
    parent: head,
    geometry: geometries.sphere,
    program: materials.tire,
    position: [0, -0.02, 0.22],
    scale: [0.06, 0.05, 0.05],
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: head,
      geometry: geometries.sphere,
      program: materials.tire,
      position: [side * 0.08, 0.05, 0.12],
      scale: [0.05, 0.05, 0.04],
    });
    addMesh(gl, {
      parent: head,
      geometry: geometries.box,
      program: materials.weaselPaw,
      position: [side * 0.16, 0.18, -0.02],
      scale: [0.1, 0.16, 0.08],
      rotationY: side * 0.35,
    });
  }

  // Tail pivots at the rump; the segment lies back along -Z.
  const tail = new THREE.Group();
  tail.position.set(0, 0.1, -0.42);
  body.add(tail);
  const tailSegment = addMesh(gl, {
    parent: tail,
    geometry: geometries.cylinder,
    program: materials.weaselTail,
    position: [0, 0.04, -0.18],
    scale: [0.09, 0.46, 0.09],
  });
  tailSegment.rotation.x = Math.PI / 2;

  const legs: THREE.Object3D[] = [];
  for (const [x, z] of [
    [-0.15, 0.26],
    [0.15, 0.26],
    [-0.15, -0.22],
    [0.15, -0.22],
  ] as const) {
    const leg = new THREE.Group();
    leg.position.set(x, -0.04, z);
    body.add(leg);
    addMesh(gl, {
      parent: leg,
      geometry: geometries.box,
      program: materials.coopPlank,
      position: [0, -0.17, 0],
      scale: [0.11, 0.34, 0.11],
    });
    legs.push(leg);
  }

  return {
    id: 'cat',
    group,
    rig,
    carried,
    kind: 'dog',
    dog: { body, head, tail, legs },
  };
}

export function createEmployeeViews(world: FarmWorld): EmployeeViews {
  const views = {} as Record<AutomationId, EmployeeView>;
  for (const id of SIMULATED_ORDER) {
    views[id] =
      id === 'harvester'
        ? createHarvesterView(world)
        : id === 'cat'
          ? createCatView(world)
          : id === 'feeder'
            ? createFeederView(world)
            : createEmployeeView(world, id);
  }
  return { views, dog: createDogView(world) };
}

/** Cat animation mood, derived from the sim goal. */
export type CatGait = 'idle' | 'walk' | 'run' | 'sit';

export function getCatGait(goal: EmployeeGoal | DogGoal): CatGait {
  switch (goal) {
    case 'cat-sit':
    case 'dog-sit':
      return 'sit';
    case 'cat-run':
    case 'cat-flee':
    case 'dog-run':
      return 'run';
    case 'cat-walk':
    case 'dog-walk':
      return 'walk';
    default:
      return 'idle';
  }
}

/**
 * Poses the procedural cat for one frame and returns the vertical bob the
 * caller applies to the root group. Sitting curls the tail and folds the back
 * legs; walking/sprinting swing the legs in a trot and stretch the body.
 */
export function applyCatPose(
  cat: CatParts,
  gait: CatGait,
  elapsed: number,
): number {
  cat.legs.forEach((leg) => {
    leg.rotation.x = 0;
    leg.scale.set(1, 1, 1);
  });
  cat.head.rotation.x = 0;

  if (gait === 'sit') {
    poseSittingCat(cat);
    return 0;
  }
  const running = gait === 'run';
  poseStandingCat(cat, running, elapsed);
  if (gait === 'idle') {
    return 0;
  }
  return poseTrottingCat(cat, running, elapsed);
}

/** Seated pose: haunches down, back legs folded, tail curled to one side. */
function poseSittingCat(cat: CatParts): void {
  const [frontLeft, frontRight, backLeft, backRight] = cat.legs;
  cat.body.position.y = 0.2;
  cat.body.rotation.x = -0.55;
  cat.head.rotation.x = 0.3;
  // Front legs stay vertical in world space; the back legs fold under.
  for (const leg of [frontLeft, frontRight]) {
    if (leg) leg.rotation.x = 0.55;
  }
  for (const leg of [backLeft, backRight]) {
    if (!leg) continue;
    leg.rotation.x = 0.95;
    leg.scale.set(1, 0.45, 1);
  }
  cat.tail.rotation.set(0.1, 1.05, 0.2);
}

/** Upright pose including the idle tail sway; sprinting stretches the body. */
function poseStandingCat(
  cat: CatParts,
  running: boolean,
  elapsed: number,
): void {
  cat.body.position.y = running ? 0.27 : 0.3;
  cat.body.rotation.x = running ? -0.12 : 0;
  cat.head.rotation.x = running ? 0.1 : 0;
  cat.tail.rotation.set(
    0.25 + Math.sin(elapsed * 3) * 0.1,
    Math.sin(elapsed * 2.2) * (running ? 0.1 : 0.25),
    0,
  );
}

/** Diagonal-pair trot; returns the bounce height for the root group. */
function poseTrottingCat(
  cat: CatParts,
  running: boolean,
  elapsed: number,
): number {
  const [frontLeft, frontRight, backLeft, backRight] = cat.legs;
  const phase = elapsed * (running ? 18 : 9);
  const amplitude = running ? 0.9 : 0.45;
  const swing = Math.sin(phase) * amplitude;
  if (frontLeft) frontLeft.rotation.x = swing;
  if (backRight) backRight.rotation.x = swing;
  if (frontRight) frontRight.rotation.x = -swing;
  if (backLeft) backLeft.rotation.x = -swing;
  return Math.abs(Math.sin(phase)) * (running ? 0.05 : 0.02);
}

function selectCarriedMaterial(
  view: EmployeeView,
  employee: GameState['employees'][AutomationId],
  index: number,
  freshCount: number,
): THREE.Material {
  if (index >= freshCount) {
    return view.carried.rottenProgram;
  }
  if (view.carryMaterial) {
    return view.carryMaterial;
  }
  return index < employee.carriedCooked
    ? view.carried.cookedProgram
    : view.carried.rawProgram;
}

function syncCarriedStack(
  view: EmployeeView,
  employee: GameState['employees'][AutomationId],
): void {
  const carriedCount =
    employee.carriedRaw +
    employee.carriedCooked +
    employee.carriedRotten +
    employee.carriedWheat +
    employee.carriedMilk;
  const freshCount =
    employee.carriedRaw +
    employee.carriedCooked +
    (view.carryMaterial ? employee.carriedWheat : 0);
  view.carried.items.forEach((item, index) => {
    item.visible = index < carriedCount;
    if (index >= carriedCount) {
      return;
    }
    item.material = selectCarriedMaterial(view, employee, index, freshCount);
    item.position.set(...getEggSlotPosition('tower', index));
  });
}

function syncPawedActor(
  view: EmployeeView,
  actor: DogState | EmployeeState,
  goal: EmployeeGoal | DogGoal,
  elapsed: number,
): void {
  const parts = view.kind === 'dog' ? view.dog : view.cat;
  if (!parts) {
    return;
  }
  view.group.position.set(actor.x, 0, actor.z);
  view.group.rotation.y = actor.facing;
  const gait = getCatGait(goal);
  view.group.position.y = applyCatPose(parts, gait, elapsed);
}

export function syncEmployees(views: EmployeeViews, state: GameState): void {
  for (const id of SIMULATED_ORDER) {
    const view = views.views[id];
    const employee = state.employees[id];
    const isActive = isEmployeeActive(state, id);
    view.group.visible = isActive && employee !== undefined;
    if (!isActive || !employee) {
      continue;
    }
    view.group.position.set(employee.x, 0, employee.z);
    view.group.rotation.y = employee.facing;

    if (view.kind === 'cat' && view.cat) {
      const gait = getCatGait(employee.goal);
      view.group.position.y = applyCatPose(view.cat, gait, state.elapsed);
      continue;
    }

    const moving = employee.path.length > 0;
    if (view.kind === 'humanoid') {
      animateFigure(view.rig, state.elapsed * 9, moving, 0.5);
      view.group.position.y = moving
        ? Math.abs(Math.sin(state.elapsed * 9)) * 0.04
        : 0;
    } else {
      view.group.position.y = 0;
    }
    syncCarriedStack(view, employee);
  }

  // The dog is not an employee: it shows only once bought.
  const dogActive = isDogActive(state);
  views.dog.group.visible = dogActive;
  if (dogActive) {
    syncPawedActor(views.dog, state.dog, state.dog.goal, state.elapsed);
  }
}
