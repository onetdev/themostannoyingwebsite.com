import * as THREE from 'three';
import {
  CHICKEN_GATE_TILE,
  CHICKEN_YARD_FENCE_RUNS,
  COOP_HOUSE_MODEL_OFFSET,
  COOP_PLOT_HALF_DEPTH,
  COOP_PLOT_HALF_WIDTH,
  COOP_YARD_ROAM,
  FARM_LAYOUT,
  tileRectToWorld,
} from '../../game';
import {
  BILLBOARD_ORDER,
  BILLBOARD_PITCH,
  BILLBOARD_YAW,
} from '../core/camera';
import {
  createLabelCanvas,
  createSpriteMesh,
  drawPill,
} from '../core/draw-sprite';
import { addMesh } from '../core/mesh';
import { createCanvasSprite, refreshCanvasSprite } from '../core/textures';
import type { FarmWorld } from '../core/world';

/**
 * Runtime-only coop visuals. The tiered coop house is authored in the Blender
 * GLBs; the expanded 8×6 free-walk yard fence, nest boxes, trough and signpost
 * stay procedural so they always match `COOP_PLOT_HALF_WIDTH`,
 * `COOP_PLOT_HALF_DEPTH` and `COOP_YARD_ROAM`.
 */
export const COOP_CHICKEN_Y = 0.06;
export const COOP_SIGN_TEXT = 'Coop';
export const COOP_SIGN_Y = 0.78;
export { COOP_YARD_ROAM };

const COOP_FENCE_HEIGHT = 0.48;

export interface CoopYardLayout {
  halfWidth: number;
  halfDepth: number;
  gateMinZ: number;
  gateMaxZ: number;
  signX: number;
  signZ: number;
}

/** Yard measurements derived from the single-coop layout config. */
export function getCoopYardLayout(): CoopYardLayout {
  const halfWidth = COOP_PLOT_HALF_WIDTH;
  const halfDepth = COOP_PLOT_HALF_DEPTH;
  // The 3×3 coop house sits in the north-west corner; its front ramp opens
  // toward the south onto the west fence gate. Local coordinates are relative
  // to the coop yard center, so the gate tile is converted through that center.
  const coopCenterZ = FARM_LAYOUT.coops[0]?.z ?? 0;
  const gateLocalMinZ = CHICKEN_GATE_TILE.tz - coopCenterZ;
  return {
    halfWidth,
    halfDepth,
    gateMinZ: gateLocalMinZ,
    gateMaxZ: gateLocalMinZ + 1,
    signX: -halfWidth + 0.75,
    signZ: halfDepth + 0.04,
  };
}

interface FenceRunOptions {
  axis: 'x' | 'z';
  fixed: number;
  from: number;
  to: number;
}

function addYardFenceRun(
  world: FarmWorld,
  parent: THREE.Group,
  { axis, fixed, from, to }: FenceRunOptions,
): void {
  const { gl, geometries, materials } = world;
  const length = to - from;
  if (length <= 0.05) {
    return;
  }
  const center = (from + to) / 2;
  for (const y of [0.42, 0.2]) {
    addMesh(gl, {
      parent,
      geometry: geometries.box,
      program: materials.coopPlankDark,
      position: axis === 'x' ? [center, y, fixed] : [fixed, y, center],
      scale: axis === 'x' ? [length, 0.055, 0.055] : [0.055, 0.055, length],
    });
  }
  const barCount = Math.max(1, Math.floor(length / 0.24));
  for (let index = 0; index <= barCount; index += 1) {
    const at = from + (length * index) / barCount;
    addMesh(gl, {
      parent,
      geometry: geometries.box,
      program: materials.meshWire,
      position: axis === 'x' ? [at, 0.26, fixed] : [fixed, 0.26, at],
      scale: [0.022, 0.3, 0.022],
    });
  }
}

function addYardFence(
  world: FarmWorld,
  parent: THREE.Group,
  layout: CoopYardLayout,
): void {
  const { gl, geometries, materials } = world;
  const { halfWidth, halfDepth } = layout;
  // Fence geometry comes from the shared yard fence runs, converted from world
  // tiles into this coop's local space so rendering and collision agree.
  const center = FARM_LAYOUT.coops[0] ?? { x: 0, z: 0 };
  for (const run of CHICKEN_YARD_FENCE_RUNS) {
    const bounds = tileRectToWorld(run);
    const minX = bounds.minX - center.x;
    const maxX = bounds.maxX - center.x;
    const minZ = bounds.minZ - center.z;
    const maxZ = bounds.maxZ - center.z;
    const width = maxX - minX;
    const depth = maxZ - minZ;
    const isHorizontal = width >= depth;
    addYardFenceRun(world, parent, {
      axis: isHorizontal ? 'x' : 'z',
      fixed: isHorizontal ? (minZ + maxZ) / 2 : (minX + maxX) / 2,
      from: isHorizontal ? minX : minZ,
      to: isHorizontal ? maxX : maxZ,
    });
  }

  const posts: Array<[number, number]> = [
    [-halfWidth, -halfDepth],
    [halfWidth, -halfDepth],
    [-halfWidth, halfDepth],
    [halfWidth, halfDepth],
    [-halfWidth, layout.gateMinZ],
    [-halfWidth, layout.gateMaxZ],
    [0, -halfDepth],
    [-halfWidth, 0],
    [halfWidth, 0],
  ];
  for (const [x, z] of posts) {
    addMesh(gl, {
      parent,
      geometry: geometries.box,
      program: materials.coopPlankDark,
      position: [x, COOP_FENCE_HEIGHT / 2, z],
      scale: [0.11, COOP_FENCE_HEIGHT, 0.11],
    });
  }
}

interface NestBoxOptions {
  x: number;
  z: number;
  rotationY: number;
}

function addNestBox(
  world: FarmWorld,
  parent: THREE.Group,
  { x, z, rotationY }: NestBoxOptions,
): void {
  const { gl, geometries, materials } = world;
  const box = new THREE.Group();
  box.position.set(x, 0, z);
  box.rotation.y = rotationY;
  parent.add(box);
  addMesh(gl, {
    parent: box,
    geometry: geometries.box,
    program: materials.coopPlankDark,
    position: [0, 0.5, 0],
    scale: [0.5, 0.4, 0.62],
  });
  addMesh(gl, {
    parent: box,
    geometry: geometries.box,
    program: materials.coopRoofWood,
    position: [0, 0.73, 0],
    scale: [0.58, 0.06, 0.7],
  });
  for (const dx of [-0.14, 0.14]) {
    addMesh(gl, {
      parent: box,
      geometry: geometries.box,
      program: materials.barnWindow,
      position: [dx, 0.52, 0.33],
      scale: [0.16, 0.2, 0.03],
    });
    addMesh(gl, {
      parent: box,
      geometry: geometries.box,
      program: materials.hay,
      position: [dx, 0.42, 0.34],
      scale: [0.16, 0.05, 0.04],
    });
  }
}

function addExpandedNestBoxes(
  world: FarmWorld,
  parent: THREE.Group,
  layout: CoopYardLayout,
): void {
  const nestX = layout.halfWidth - 0.35;
  const startZ = -layout.halfDepth + 0.9;
  for (let index = 0; index < 2; index += 1) {
    addNestBox(world, parent, {
      x: nestX,
      z: startZ + index * 1.0,
      rotationY: -Math.PI / 2,
    });
  }
}

function addExpandedTrough(
  world: FarmWorld,
  parent: THREE.Group,
  layout: CoopYardLayout,
): void {
  const { gl, geometries, materials } = world;
  const troughX = -layout.halfWidth + 0.35;
  const troughZ = Math.min(layout.halfDepth - 0.8, 0.6);
  const length = Math.min(1.4, layout.halfDepth * 0.9);
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.coopPlankDark,
    position: [troughX, 0.1, troughZ],
    scale: [0.36, 0.18, length],
  });
  addMesh(gl, {
    parent,
    geometry: geometries.box,
    program: materials.water,
    position: [troughX, 0.2, troughZ],
    scale: [0.26, 0.03, length - 0.1],
  });
}

function addSignPost(
  world: FarmWorld,
  parent: THREE.Group,
  layout: CoopYardLayout,
): void {
  addMesh(world.gl, {
    parent,
    geometry: world.geometries.box,
    program: world.materials.coopPlankDark,
    position: [layout.signX, 0.3, layout.signZ],
    scale: [0.08, 0.6, 0.08],
  });
}

/**
 * Procedural expanded yard: fence, nest boxes, trough and signpost sized from
 * the single-coop layout constants. Tiered coop houses are still authored in
 * the GLBs and mounted under the same body.
 */
export function createCoopYard(
  world: FarmWorld,
  parent: THREE.Group,
): THREE.Group {
  const yard = new THREE.Group();
  yard.name = 'coopYard';
  yard.userData.eggTowerRuntime = true;
  parent.add(yard);
  const layout = getCoopYardLayout();
  addYardFence(world, yard, layout);
  addExpandedNestBoxes(world, yard, layout);
  addExpandedTrough(world, yard, layout);
  addSignPost(world, yard, layout);
  return yard;
}

function hasLegacyFourByFourFence(model: THREE.Object3D): boolean {
  let wireCount = 0;
  let maxExtent = 0;
  model.traverse((object) => {
    if (!object.name.startsWith('meshWire')) {
      return;
    }
    wireCount += 1;
    maxExtent = Math.max(
      maxExtent,
      Math.abs(object.position.x),
      Math.abs(object.position.z),
    );
  });
  return wireCount > 0 && maxExtent <= 2.05;
}

function moveCoopSignAnchor(model: THREE.Object3D): void {
  const anchor = model.getObjectByName('coopSign');
  if (!anchor) {
    return;
  }
  const layout = getCoopYardLayout();
  // The model is shifted onto the authored house tile, so undo that shift to
  // keep the sign on the yard's front fence.
  anchor.position.set(
    layout.signX - COOP_HOUSE_MODEL_OFFSET.x,
    COOP_SIGN_Y,
    layout.signZ - COOP_HOUSE_MODEL_OFFSET.z,
  );
}

const preparedCoopModels = new WeakSet<THREE.Object3D>();

/**
 * Aligns the mounted coop GLB with the runtime layout: offsets the authored
 * house (modelled around its own origin) onto the 3×3 `chickenCoop` tile so
 * rendering matches collision and the exported map, hides the legacy fence
 * baked into older GLBs, and moves the sign anchor to the new front fence.
 */
export function prepareCoopModel(body: THREE.Object3D): void {
  for (const child of body.children) {
    if (child.userData.eggTowerRuntime || preparedCoopModels.has(child)) {
      continue;
    }
    preparedCoopModels.add(child);
    if (!hasLegacyFourByFourFence(child)) {
      continue;
    }
    child.position.x += COOP_HOUSE_MODEL_OFFSET.x;
    child.position.z += COOP_HOUSE_MODEL_OFFSET.z;
    child.traverse((object) => {
      const isLegacyRail =
        object.name.startsWith('coopPlankDark') &&
        object.position.y < 0.5 &&
        (Math.abs(object.position.x) >= 1.95 ||
          Math.abs(object.position.z) >= 1.95);
      if (object.name.startsWith('meshWire') || isLegacyRail) {
        object.visible = false;
      }
    });
    moveCoopSignAnchor(child);
  }
}

export function createChicken(
  world: FarmWorld,
  parent: THREE.Group,
  [x, z]: readonly [number, number],
): THREE.Group {
  const { gl, geometries, materials } = world;
  const bird = new THREE.Group();
  bird.name = 'chicken';
  bird.position.set(x, COOP_CHICKEN_Y, z);
  parent.add(bird);
  addMesh(gl, {
    parent: bird,
    geometry: geometries.sphere,
    program: materials.chicken,
    position: [0, 0.13, 0],
    scale: [0.34, 0.4, 0.3],
  });
  addMesh(gl, {
    parent: bird,
    geometry: geometries.sphere,
    program: materials.chicken,
    position: [0, 0.32, 0.12],
    scale: [0.22, 0.22, 0.22],
  });
  addMesh(gl, {
    parent: bird,
    geometry: geometries.box,
    program: materials.chickenBeak,
    position: [0, 0.29, 0.25],
    scale: [0.09, 0.08, 0.12],
  });
  addMesh(gl, {
    parent: bird,
    geometry: geometries.box,
    program: materials.chickenComb,
    position: [0, 0.46, 0.12],
    scale: [0.08, 0.1, 0.11],
  });
  return bird;
}

/** Canvas label sprite for the single coop; positioned by the GLB `coopSign` anchor. */
export function createCoopSign(
  world: FarmWorld,
  parent: THREE.Group,
): THREE.Mesh {
  const { gl } = world;
  const label = createLabelCanvas(256, 96);
  const sprite = createCanvasSprite(gl, label.canvas);
  const mesh = createSpriteMesh(gl, sprite);
  parent.add(mesh);
  mesh.rotation.set(BILLBOARD_PITCH, BILLBOARD_YAW, 0, BILLBOARD_ORDER);
  mesh.scale.set(256 * 0.0027, 96 * 0.0027, 1);
  mesh.visible = true;
  refreshCanvasSprite(
    sprite,
    () =>
      drawPill(label, {
        text: COOP_SIGN_TEXT,
        background: '#7a4e2d',
        foreground: '#f7ecd2',
        fontSize: 44,
        padX: 22,
        padY: 14,
      }),
    'coop-sign',
  );
  return mesh;
}
