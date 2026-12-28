import * as THREE from 'three';
import { FARM_LAYOUT } from '#/game/layout/positions';
import { addMesh } from '#/render/core/mesh';
import {
  createProgressBar,
  type ProgressBar,
  type ProgressBarState,
  updateWorldBar,
} from '#/render/core/progress';
import type { FarmWorld } from '#/render/core/world';

export interface BakerySmoke {
  anchor: THREE.Group;
  puffs: THREE.Group[];
}

export interface BakeryView {
  root: THREE.Group;
  ovenGlow: THREE.Object3D;
  smoke: BakerySmoke;
  millProgress: ProgressBar;
  bakeProgress: ProgressBar;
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
