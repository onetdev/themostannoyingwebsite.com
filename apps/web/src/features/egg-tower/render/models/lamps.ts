import * as THREE from 'three';
import { LAMP_POSTS } from '../../game';
import { addMesh } from '../core/mesh';
import type { FarmWorld } from '../core/world';

/**
 * Street lamp posts around the farm yard. Unlit during the day; at night the
 * lantern head glows warm yellow and a soft additive halo fades in with it.
 */

const POST_HEIGHT = 1.9;
const POST_THICKNESS = 0.08;
const HEAD_SIZE = 0.24;
const HALO_SIZE = 1.05;
const LAMP_LIGHT_COLOR = 0xffc46b;
const LAMP_LIGHT_HEIGHT = 1.62;
const LAMP_LIGHT_RANGE = 4.4;
const LAMP_LIGHT_INTENSITY = 2.6;

export interface LampPostView {
  root: THREE.Group;
  head: THREE.Mesh;
  halo: THREE.Mesh;
  /** Warm pool of light cast on the ground at the lamp's foot. */
  light: THREE.PointLight;
  /** 0..1 blend for the current night level. */
  glow: number;
}

export interface LampsView {
  posts: LampPostView[];
}

export function createLamps(world: FarmWorld): LampsView {
  const { gl, scene, geometries, materials } = world;
  const posts: LampPostView[] = [];
  for (const spec of LAMP_POSTS) {
    const root = new THREE.Group();
    root.position.set(spec.x, 0, spec.z);
    root.rotation.y = spec.rotationY;
    scene.add(root);

    // Base plate, pole and short arm.
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.fenceDark,
      position: [0, 0.04, 0],
      scale: [0.26, 0.08, 0.26],
    });
    addMesh(gl, {
      parent: root,
      geometry: geometries.cylinder,
      program: materials.fenceDark,
      position: [0, POST_HEIGHT / 2, 0],
      scale: [POST_THICKNESS, POST_HEIGHT, POST_THICKNESS],
    });
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.fenceDark,
      position: [0, POST_HEIGHT, 0.16],
      scale: [0.06, 0.06, 0.36],
    });
    // Lantern housing hanging from the arm, plus the glowing bulb.
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.dataCenterDark,
      position: [0, POST_HEIGHT - 0.08, 0.32],
      scale: [0.18, 0.12, 0.18],
    });
    const head = addMesh(gl, {
      parent: root,
      geometry: geometries.sphere,
      program: materials.headlight,
      position: [0, POST_HEIGHT - 0.16, 0.32],
      scale: [HEAD_SIZE, HEAD_SIZE, HEAD_SIZE],
    });
    head.castShadow = false;
    head.receiveShadow = false;
    head.userData.eggTowerDynamic = true;
    head.userData.eggTowerKeep = true;
    head.visible = false;

    const haloMaterial = new THREE.MeshBasicMaterial({
      color: materials.headlight.color.clone(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    haloMaterial.userData.eggTowerOwned = true;
    const halo = new THREE.Mesh(geometries.sphere, haloMaterial);
    halo.position.set(0, POST_HEIGHT - 0.16, 0.32);
    halo.scale.setScalar(HALO_SIZE);
    halo.visible = false;
    halo.userData.eggTowerDynamic = true;
    halo.userData.eggTowerKeep = true;
    halo.renderOrder = 2;
    root.add(halo);

    // Warm point light hanging under the lantern; intensity fades with the
    // night blend. Created once per post so the light count never changes.
    const light = new THREE.PointLight(
      LAMP_LIGHT_COLOR,
      0,
      LAMP_LIGHT_RANGE,
      1.6,
    );
    light.position.set(0, LAMP_LIGHT_HEIGHT, 0.32);
    light.castShadow = false;
    root.add(light);

    posts.push({ root, head, halo, light, glow: 0 });
  }
  return { posts };
}

/** Fades the lamp heads and halos in with the night strength (0..1). */
export function syncLamps(lamps: LampsView, nightness: number): void {
  const glow = Math.min(1, Math.max(0, nightness));
  for (const post of lamps.posts) {
    post.glow = glow;
    const visible = glow > 0.04;
    post.head.visible = visible;
    post.halo.visible = visible;
    if (!visible) {
      post.light.intensity = 0;
      continue;
    }
    const pulse = 0.92 + Math.sin(glow * 12) * 0.04;
    post.head.scale.setScalar(HEAD_SIZE * (0.8 + glow * 0.4));
    post.halo.scale.setScalar(HALO_SIZE * (0.65 + glow * 0.5) * pulse);
    (post.halo.material as THREE.MeshBasicMaterial).opacity =
      glow * 0.28 * pulse;
    post.light.intensity = glow * LAMP_LIGHT_INTENSITY * pulse;
  }
}
