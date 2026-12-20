import * as THREE from 'three';
import {
  type GameState,
  WEASEL_DIG_SECONDS,
  WEASEL_GRAB_SECONDS,
  WEASEL_RETREAT_SECONDS,
  type WeaselState,
} from '../../game';
import { addMesh } from '../core/mesh';
import type { FarmWorld } from '../core/world';

/** Per-phase timing shared with the simulation. */
export const WEASEL_TIMING = {
  dig: WEASEL_DIG_SECONDS,
  grab: WEASEL_GRAB_SECONDS,
  retreat: WEASEL_RETREAT_SECONDS,
} as const;

export interface WeaselView {
  /** Root at the burrow, facing the coop. */
  group: THREE.Group;
  /** Animated parts ride this group so the hole stays put. */
  body: THREE.Group;
  /** The dirt hole and mound in the grass. */
  burrow: THREE.Group;
  tail: THREE.Group;
}

export interface WeaselPool {
  views: WeaselView[];
}

const MAX_WEASELS = 4;
const HOLE_RADIUS = 0.24;
const MOUND_HEIGHT = 0.1;
const _OPENER_RADIUS = 0.11;

function buildBurrow(world: FarmWorld): {
  burrow: THREE.Group;
  holeMesh: THREE.Mesh;
  moundMeshes: THREE.Mesh[];
  opener: THREE.Group;
} {
  const { gl, geometries, materials } = world;
  const burrow = new THREE.Group();
  burrow.visible = false;
  burrow.userData.eggTowerDynamic = true;
  burrow.userData.eggTowerKeep = true;

  // Dark opening flush with the grass; scaled open during the dig phase.
  const holeMesh = addMesh(gl, {
    parent: burrow,
    geometry: geometries.sphere,
    program: materials.barnWindow,
    position: [0, 0.016, 0],
    scale: [HOLE_RADIUS * 2, 0.04, HOLE_RADIUS * 2],
    castShadow: false,
  });

  // Loose dirt ring pushed up around the rim.
  const moundMeshes: THREE.Mesh[] = [];
  const ringSegments = 8;
  for (let index = 0; index < ringSegments; index += 1) {
    const angle = (index / ringSegments) * Math.PI * 2;
    const radius = HOLE_RADIUS + 0.05;
    const mound = addMesh(gl, {
      parent: burrow,
      geometry: geometries.sphere,
      program: materials.cornSoil,
      position: [
        Math.sin(angle) * radius,
        MOUND_HEIGHT * 0.35,
        Math.cos(angle) * radius,
      ],
      scale: [0.16, MOUND_HEIGHT, 0.16],
    });
    moundMeshes.push(mound);
  }

  // Two little mole-like paws that push the turf aside while digging.
  const opener = new THREE.Group();
  burrow.add(opener);
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: opener,
      geometry: geometries.sphere,
      program: materials.weaselPaw,
      position: [side * 0.12, 0.05, 0],
      scale: [0.09, 0.07, 0.15],
    });
  }
  opener.visible = false;
  return { burrow, holeMesh, moundMeshes, opener };
}

function buildWeasel(world: FarmWorld): WeaselView {
  const { gl, geometries, materials } = world;
  const group = new THREE.Group();
  group.visible = false;
  world.scene.add(group);

  const { burrow, opener } = buildBurrow(world);
  group.add(burrow);
  // The burrow keeps its own reference for animation; stash the opener on it.
  burrow.userData.opener = opener;

  const body = new THREE.Group();
  body.name = 'body';
  body.position.y = 0;
  group.add(body);

  addMesh(gl, {
    parent: body,
    geometry: geometries.sphere,
    program: materials.weasel,
    position: [0, 0.16, 0],
    scale: [0.2, 0.18, 0.42],
  });
  addMesh(gl, {
    parent: body,
    geometry: geometries.sphere,
    program: materials.weasel,
    position: [0, 0.22, 0.26],
    scale: [0.18, 0.17, 0.2],
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: body,
      geometry: geometries.sphere,
      program: materials.weasel,
      position: [side * 0.08, 0.34, 0.24],
      scale: [0.07, 0.09, 0.05],
    });
    addMesh(gl, {
      parent: body,
      geometry: geometries.sphere,
      program: materials.barnWindow,
      position: [side * 0.06, 0.25, 0.35],
      scale: [0.035, 0.035, 0.035],
    });
  }
  const tail = new THREE.Group();
  tail.name = 'tail';
  tail.position.set(0, 0.17, -0.2);
  body.add(tail);
  addMesh(gl, {
    parent: tail,
    geometry: geometries.sphere,
    program: materials.weaselTail,
    position: [0, 0, -0.34],
    scale: [0.14, 0.13, 0.72],
  });

  for (const x of [-0.1, 0.1]) {
    for (const z of [-0.12, 0.12]) {
      addMesh(gl, {
        parent: body,
        geometry: geometries.box,
        program: materials.weaselPaw,
        position: [x, 0.04, z],
        scale: [0.06, 0.08, 0.12],
      });
    }
  }
  return { group, body, burrow, tail };
}

export function createWeaselPool(world: FarmWorld): WeaselPool {
  return {
    views: Array.from({ length: MAX_WEASELS }, () => buildWeasel(world)),
  };
}

/** 0 → 1 progress of the weasel's emergence from its hole. */
function getSurfacingProgress(weasel: WeaselState): number {
  const timing = WEASEL_TIMING;
  if (weasel.phase === 'digging') {
    return THREE.MathUtils.clamp(weasel.phaseTimer / timing.dig, 0, 1);
  }
  if (weasel.phase === 'grabbing') {
    return 1;
  }
  if (weasel.phase === 'retreating') {
    return 1 - THREE.MathUtils.clamp(weasel.phaseTimer / timing.retreat, 0, 1);
  }
  // Legacy above-ground phases stay fully surfaced.
  return 1;
}

function animateBurrow(view: WeaselView, weasel: WeaselState): void {
  const timing = WEASEL_TIMING;
  const isBurrowed =
    weasel.phase === 'digging' ||
    weasel.phase === 'grabbing' ||
    weasel.phase === 'retreating';
  if (!isBurrowed) {
    view.burrow.visible = false;
    return;
  }
  view.burrow.visible = true;
  const elapsed = weasel.phaseTimer;
  // The hole punches open in the first third of the dig, stays open through
  // the grab and seals again during the retreat.
  const open =
    weasel.phase === 'digging'
      ? THREE.MathUtils.clamp(elapsed / (timing.dig * 0.45), 0, 1)
      : weasel.phase === 'retreating'
        ? 1 -
          THREE.MathUtils.clamp(
            (elapsed - timing.retreat * 0.4) / (timing.retreat * 0.6),
            0,
            1,
          )
        : 1;
  const scale = THREE.MathUtils.lerp(0.2, 1, open);
  view.burrow.scale.set(scale, 1, scale);

  const opener = view.burrow.userData.opener as THREE.Group | undefined;
  if (opener) {
    opener.visible = weasel.phase === 'digging' && open < 1;
    // Paws scrabbling in the dirt while the hole grows.
    const scrabbling = Math.sin(elapsed * 26) * 0.06;
    opener.position.x = scrabbling;
    opener.rotation.y = Math.sin(elapsed * 18) * 0.2;
    opener.position.y = 0.02 + Math.abs(Math.sin(elapsed * 14)) * 0.03;
  }
}

function syncWeasel(
  view: WeaselView,
  weasel: WeaselState,
  elapsed: number,
): void {
  view.group.visible = true;
  view.group.position.set(weasel.x, 0.012, weasel.z);
  view.group.rotation.y = weasel.facing;
  animateBurrow(view, weasel);

  const surfacing = getSurfacingProgress(weasel);
  // The body rises out of the hole (negative Y hides it inside the ground).
  const bodyY = THREE.MathUtils.lerp(-0.5, 0, surfacing);
  view.body.position.y = bodyY;
  view.tail.rotation.y = Math.sin(elapsed * 9 + weasel.id) * 0.35;
  if (weasel.phase === 'grabbing') {
    // Lunge up when the weasel clamps onto the hen, then sink with it.
    const progress = THREE.MathUtils.clamp(
      weasel.phaseTimer / WEASEL_TIMING.grab,
      0,
      1,
    );
    const lunge = Math.sin(progress * Math.PI) * 0.12;
    view.body.position.y = bodyY + lunge;
    view.body.rotation.x = -Math.sin(progress * Math.PI) * 0.3;
  } else {
    view.body.rotation.x = 0;
  }
}

export function syncWeasels(pool: WeaselPool, state: GameState): void {
  pool.views.forEach((view, index) => {
    const weasel = state.weasels[index];
    if (!weasel) {
      view.group.visible = false;
      return;
    }
    syncWeasel(view, weasel, state.elapsed);
  });
}
