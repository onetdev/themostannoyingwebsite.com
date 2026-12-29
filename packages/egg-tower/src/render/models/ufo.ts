import * as THREE from 'three';
import { ufoConfig } from '#/config';
import { getCowSlotPosition, type UfoState } from '#/game';
import { addMesh } from '#/render/core/mesh';
import type { FarmWorld } from '#/render/core/world';
import { getUfoPose, type UfoPose } from './ufo-pose';

export interface UfoView {
  root: THREE.Group;
  body: THREE.Group;
  beam: THREE.Mesh;
  beamMaterial: THREE.MeshBasicMaterial;
  /** Last pose computed by `syncUfo`, read by the dairy cow lift. */
  pose: UfoPose | null;
}

const BEAM_HEIGHT = ufoConfig.altitude;
const BEAM_TOP_RADIUS = 0.22;
const BEAM_BOTTOM_RADIUS = 0.95;

/**
 * Procedural flying saucer with a translucent blue tractor beam. Built from
 * the farm's shared low-poly geometries (no authored GLB) so it can appear
 * above the cattle area at night.
 */
export function createUfoView(world: FarmWorld): UfoView {
  const { geometries, scene, materials } = world;
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const body = new THREE.Group();
  root.add(body);

  // Flattened hull disc.
  addMesh(world.gl, {
    parent: body,
    geometry: geometries.sphere,
    program: materials.ufoHull,
    position: [0, 0, 0],
    scale: [1.9, 0.32, 1.9],
    castShadow: false,
  });
  // Upper dome.
  addMesh(world.gl, {
    parent: body,
    geometry: geometries.sphere,
    program: materials.ufoDome,
    position: [0, 0.2, 0],
    scale: [0.72, 0.56, 0.72],
    castShadow: false,
  });
  // Rim lights.
  for (let index = 0; index < 8; index += 1) {
    const angle = (index / 8) * Math.PI * 2;
    addMesh(world.gl, {
      parent: body,
      geometry: geometries.sphere,
      program: materials.ufoLight,
      position: [Math.sin(angle) * 0.86, 0.02, Math.cos(angle) * 0.86],
      scale: [0.12, 0.08, 0.12],
      castShadow: false,
    });
  }

  // Additive translucent blue cone hanging below the hull.
  const beamGeometry = new THREE.CylinderGeometry(
    BEAM_TOP_RADIUS,
    BEAM_BOTTOM_RADIUS,
    BEAM_HEIGHT,
    20,
    1,
    true,
  );
  beamGeometry.translate(0, -BEAM_HEIGHT / 2, 0);
  const beamMaterial = new THREE.MeshBasicMaterial({
    color: ufoConfig.beamColor,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  beamMaterial.userData.eggTowerOwned = true;
  const beam = new THREE.Mesh(beamGeometry, beamMaterial);
  beam.visible = false;
  beam.renderOrder = 2;
  body.add(beam);
  world.extraDisposers?.push(() => beamGeometry.dispose());

  return { root, body, beam, beamMaterial, pose: null };
}

/** Hides the saucer (no active visit). Leaves the last pose for reference. */
export function hideUfo(view: UfoView): void {
  view.root.visible = false;
  view.beam.visible = false;
  view.pose = null;
}

/**
 * Applies the current UFO visit to the procedural view. Reads the target cow
 * slot from the sim state; god mode still flies and beams but does not lift.
 */
export function syncUfo(
  view: UfoView,
  ufo: UfoState | null,
  elapsed: number,
  godMode: boolean,
): void {
  if (!ufo) {
    hideUfo(view);
    return;
  }
  const target = getCowSlotPosition(ufo.targetCow);
  const pose = getUfoPose({
    ufo,
    target,
    elapsed,
    willAbduct: !godMode,
  });
  view.pose = pose;
  view.root.visible = true;
  view.root.position.set(pose.x, pose.y, pose.z);
  view.root.rotation.y = pose.facing;
  view.body.rotation.z = pose.bank;
  view.body.rotation.x = pose.flying ? 0.08 : Math.sin(elapsed * 1.2) * 0.03;

  view.beam.visible = pose.beam > 0.001;
  view.beamMaterial.opacity = ufoConfig.beamOpacity * pose.beam;
  const pulse = 1 + Math.sin(elapsed * 14) * 0.04;
  view.beam.scale.set(pose.beam * pulse, 1, pose.beam * pulse);
}
