import * as THREE from 'three';
import {
  syncVehicleLights,
  type VehicleLamp,
  type VehicleLights,
} from '#/render/core/vehicle-lights';
import type { FarmWorld } from '#/render/core/world';

/**
 * Night light rig for one road vehicle: lamp swaps, additive glows at each
 * head/tail lamp, and a flat additive beam patch on the road ahead. Everything
 * is parented to the vehicle root, so it follows the body's transform/scale.
 */

const HEAD_GLOW_SCALE = 0.34;
const TAIL_GLOW_SCALE = 0.26;
const BEAM_LENGTH = 2.2;
const BEAM_WIDTH = 1.5;

export interface VehicleLightView {
  lamps: VehicleLamp[];
  glowGroup: THREE.Group;
  beam: THREE.Mesh;
}

export interface VehicleLightSpec {
  /** Headlight lamp meshes (front, +Z local). */
  headlamps: THREE.Mesh[];
  /** Taillight lamp meshes (rear, -Z local). */
  taillamps: THREE.Mesh[];
  /** Local centers of the headlamps (glow anchors). */
  headPositions: readonly [number, number, number][];
  /** Local centers of the taillamps (glow anchors). */
  tailPositions: readonly [number, number, number][];
  /** Local center of the road beam patch (already offset ahead of the bumper). */
  beamPosition: readonly [number, number, number];
  /** Y rotation mapping the beam's local +Z onto the vehicle's forward axis. */
  beamRotationY?: number;
}

export function createVehicleLightView(
  world: FarmWorld,
  parent: THREE.Object3D,
  lights: VehicleLights,
  spec: VehicleLightSpec,
): VehicleLightView {
  const { geometries, materials } = world;
  const lamps: VehicleLamp[] = [
    ...spec.headlamps.map((mesh) => ({
      mesh,
      day: materials.headlight,
      night: lights.headLit,
    })),
    ...spec.taillamps.map((mesh) => ({
      mesh,
      day: materials.taillight,
      night: lights.tailLit,
    })),
  ];

  const glowGroup = new THREE.Group();
  parent.add(glowGroup);

  const addGlow = (
    material: THREE.Material,
    position: readonly [number, number, number],
    scale: number,
    zOffset: number,
  ) => {
    const glow = new THREE.Mesh(geometries.sphere, material);
    glow.position.set(position[0], position[1], position[2] + zOffset);
    glow.scale.setScalar(scale);
    glow.castShadow = false;
    glow.receiveShadow = false;
    glow.renderOrder = 2;
    glowGroup.add(glow);
  };
  for (const position of spec.headPositions) {
    addGlow(lights.headGlow, position, HEAD_GLOW_SCALE, 0.05);
  }
  for (const position of spec.tailPositions) {
    addGlow(lights.tailGlow, position, TAIL_GLOW_SCALE, -0.04);
  }

  // Flat additive patch on the road ahead of the bumper; the beam's own long
  // axis is local +Z, rotated onto the vehicle's forward axis.
  const beam = new THREE.Mesh(geometries.box, lights.beam);
  beam.position.set(...spec.beamPosition);
  beam.rotation.y = spec.beamRotationY ?? 0;
  beam.scale.set(BEAM_WIDTH, 0.002, BEAM_LENGTH);
  beam.castShadow = false;
  beam.receiveShadow = false;
  beam.renderOrder = 1;
  parent.add(beam);

  return { lamps, glowGroup, beam };
}

export function syncVehicleLightView(
  view: VehicleLightView,
  lights: VehicleLights,
  nightness: number,
): void {
  const glow = syncVehicleLights(lights, view.lamps, nightness);
  const lit = glow > 0;
  view.glowGroup.visible = lit;
  view.beam.visible = lit;
}
