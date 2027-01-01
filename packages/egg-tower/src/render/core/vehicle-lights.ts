import * as THREE from 'three';

/**
 * Shared night lighting for road vehicles (ambient cars and the pickup truck).
 * Daytime the head/tail lamp meshes use the shared toon palette; at night they
 * swap to unlit emissive materials and pick up an additive halo plus lit
 * pools projected onto the road (a warm headlight pool ahead, a small dim red
 * pool behind). Materials are shared across every vehicle and updated once per
 * frame from the nightness blend, so no per-vehicle clones or light recompiles.
 */

const HEAD_LIT_COLOR = 0xfff6cf;
const TAIL_LIT_COLOR = 0xff4b3a;
const BEAM_COLOR = 0xfff2c0;

const HEAD_GLOW_OPACITY = 0.32;
const TAIL_GLOW_OPACITY = 0.22;
const BEAM_OPACITY = 0.55;
/** Rear pool is much dimmer than the headlight pool on the road. */
const TAIL_BEAM_OPACITY = 0.16;

export interface VehicleLights {
  headLit: THREE.MeshBasicMaterial;
  tailLit: THREE.MeshBasicMaterial;
  headGlow: THREE.MeshBasicMaterial;
  tailGlow: THREE.MeshBasicMaterial;
  beam: THREE.MeshBasicMaterial;
  tailBeam: THREE.MeshBasicMaterial;
}

function createGlowMaterial(color: number): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  material.userData = { ...material.userData, eggTowerOwned: true };
  return material;
}

function createBeamMaterial(color: number): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexColors: true,
    toneMapped: false,
  });
  material.userData = { ...material.userData, eggTowerOwned: true };
  return material;
}

function createLitMaterial(color: number): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    color,
    toneMapped: false,
  });
  material.userData = { ...material.userData, eggTowerOwned: true };
  return material;
}

export function createVehicleLights(): VehicleLights {
  // Owned materials: their meshes live in the world scene, so `disposeObject`
  // releases them at teardown via the `eggTowerOwned` flag.
  return {
    headLit: createLitMaterial(HEAD_LIT_COLOR),
    tailLit: createLitMaterial(TAIL_LIT_COLOR),
    headGlow: createGlowMaterial(HEAD_LIT_COLOR),
    tailGlow: createGlowMaterial(TAIL_LIT_COLOR),
    beam: createBeamMaterial(BEAM_COLOR),
    tailBeam: createBeamMaterial(TAIL_LIT_COLOR),
  };
}

/** A lamp mesh whose material swaps between the day toon and night emissive. */
export interface VehicleLamp {
  mesh: THREE.Mesh;
  day: THREE.Material;
  night: THREE.Material;
}

/**
 * Swaps the given lamp meshes to their night materials and updates the shared
 * glow/pool opacities from nightness. Returns the clamped glow (0 when off) so
 * each vehicle view can hide its own glow/pool meshes.
 */
export function syncVehicleLights(
  lights: VehicleLights,
  lamps: readonly VehicleLamp[],
  nightness: number,
): number {
  const glow = Math.min(1, Math.max(0, nightness));
  const lit = glow > 0.04;
  for (const lamp of lamps) {
    lamp.mesh.material = lit ? lamp.night : lamp.day;
  }
  const active = lit ? glow : 0;
  lights.headGlow.opacity = active * HEAD_GLOW_OPACITY;
  lights.tailGlow.opacity = active * TAIL_GLOW_OPACITY;
  lights.beam.opacity = active * BEAM_OPACITY;
  lights.tailBeam.opacity = active * TAIL_BEAM_OPACITY;
  return active;
}
