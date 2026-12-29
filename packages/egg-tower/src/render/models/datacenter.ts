import * as THREE from 'three';
import { economyConfig } from '#/config';
import { FARM_LAYOUT } from '#/game/layout/positions';
import type { FarmWorld } from '#/render/core/world';

/**
 * Runtime scaffolding for the data-center venue on the fenced lot. The 5x5
 * server blocks, glass bands, lit windows, fence and roof/antenna are authored
 * per level in `datacenter-l1..l5.glb`; the GLB binding mounts the matching
 * variant and binds its lit window meshes and aviation beacon here.
 */
export interface DataCenterView {
  root: THREE.Group;
  /** Lit window meshes bound from the mounted `datacenter-lN` GLB. */
  windows: THREE.Mesh[];
  /** Aviation beacon bound from `datacenter-l5`; toggled while fully built. */
  beacon: THREE.Object3D | null;
}

export function createDataCenter(world: FarmWorld): DataCenterView {
  const root = new THREE.Group();
  root.position.set(FARM_LAYOUT.dataCenter.x, 0, FARM_LAYOUT.dataCenter.z);
  world.scene.add(root);
  root.visible = false;
  return { root, windows: [], beacon: null };
}

/**
 * Shows the built data center and pulses its authored lit windows so the venue reads
 * as an active data center. `nightness` (0..1) brightens the blink at night.
 */
export function syncDataCenter(
  view: DataCenterView,
  level: number,
  elapsed: number,
  nightness = 0,
): void {
  const clamped = Math.max(
    0,
    Math.min(economyConfig.dataCenter.maxLevel, level),
  );
  view.root.visible = clamped > 0;
  if (!view.root.visible) {
    return;
  }
  // Rack LEDs blink in two independent wave layers so the facade reads as
  // busy server traffic; the blinking stays lively day and night, with a
  // slight night boost.
  const speed = 6.5 + nightness * 2.5;
  view.windows.forEach((window, index) => {
    const phase = index * 1.7;
    const fast = Math.sin(elapsed * speed + phase);
    const slow = Math.sin(elapsed * 2.1 + phase * 0.37) > -0.2;
    window.visible = fast > -0.25 && slow;
  });
  if (!view.beacon) {
    return;
  }
  // Red aviation beacon blinks twice a second at night once the roof is built.
  const pulse = 0.55 + 0.45 * nightness;
  view.beacon.visible =
    clamped >= economyConfig.dataCenter.maxLevel &&
    Math.sin(elapsed * 3.2) * pulse > -0.2;
}
