import * as THREE from 'three';
import { FARM_LAYOUT } from '#/game/layout/positions';
import type { FarmWorld } from '#/render/core/world';

export interface SiloView {
  root: THREE.Group;
  wheatStack: THREE.Object3D[];
}

export function createSilo(world: FarmWorld): SiloView {
  const root = new THREE.Group();
  root.position.set(FARM_LAYOUT.silo.x, 0, FARM_LAYOUT.silo.z);
  world.scene.add(root);
  root.visible = false;
  // The silo tank, ladder, tiers and wheat pile are authored per level in
  // `silo-l1..l3.glb`. These empty placeholders are replaced by the GLB
  // `wheatModel-*` nodes on mount so `syncSilo` can reveal sheaves by stock.
  const wheatStack: THREE.Object3D[] = [];
  for (let index = 0; index < 10; index += 1) {
    const sheaf = new THREE.Object3D();
    sheaf.name = `wheatModel-${index}`;
    sheaf.visible = false;
    root.add(sheaf);
    wheatStack.push(sheaf);
  }
  return { root, wheatStack };
}

export function syncSilo(view: SiloView, built: boolean, wheat: number): void {
  view.root.visible = built;
  const shown = Math.min(view.wheatStack.length, Math.ceil(wheat / 2));
  view.wheatStack.forEach((sheaf, index) => {
    sheaf.visible = built && index < shown;
  });
}
