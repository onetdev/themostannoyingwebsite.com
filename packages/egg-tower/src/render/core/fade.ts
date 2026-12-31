import * as THREE from 'three';
import { renderConfig } from '#/config';
import { getCustomerTravelPoints } from '#/game/layout/positions';
import type { CustomerState } from '#/game/types';

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Stateless customer alpha: fades in over the first stretch from the pavement
 * spawn point and (for leaving customers) fades out over the last stretch to
 * the pavement exit so removal at the exit is invisible. Pure position/phase
 * math means pool index shifts never restart an active customer's fade.
 */
export function getCustomerFadeOpacity(
  customer: Pick<CustomerState, 'x' | 'z' | 'phase'>,
  islandSeed: number,
): number {
  const { spawn, exit } = getCustomerTravelPoints(islandSeed);
  const fadeDistance = renderConfig.customers.fadeDistance;
  const fadeIn = clamp01(
    Math.hypot(customer.x - spawn.x, customer.z - spawn.z) / fadeDistance,
  );
  if (customer.phase !== 'leaving') {
    return fadeIn;
  }
  const fadeOut = clamp01(
    Math.hypot(exit.x - customer.x, exit.z - customer.z) / fadeDistance,
  );
  return Math.min(fadeIn, fadeOut);
}

export type GroupOpacityFader = (root: THREE.Object3D, alpha: number) => void;

/** UserData flag marking non-fading helper meshes (e.g. shadow decals). */
export const SKIP_GROUP_FADE = 'skipGroupFade';

/** Decal height: above road dashes (box tops at y 0.03). */
const SHADOW_BLOB_Y = 0.04;
/** Peak blob opacity while the actor body is still translucent. */
const SHADOW_BLOB_MAX_OPACITY = 0.32;
/** Procedural radial texture size in pixels; shared by every blob. */
const SHADOW_BLOB_TEXTURE_SIZE = 64;

const BLOB_POSITIONS = new Float32Array([
  -0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0,
]);
const BLOB_UVS = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);

const blobGeometry = new THREE.BufferGeometry();
blobGeometry.setAttribute(
  'position',
  new THREE.BufferAttribute(BLOB_POSITIONS, 3),
);
blobGeometry.setAttribute('uv', new THREE.BufferAttribute(BLOB_UVS, 2));
blobGeometry.setIndex([0, 1, 2, 0, 2, 3]);

let sharedBlobTexture: THREE.DataTexture | null = null;

/** Soft radial falloff texture (white RGB + alpha), built without DOM canvas. */
function getShadowBlobTexture(): THREE.DataTexture {
  if (sharedBlobTexture) {
    return sharedBlobTexture;
  }
  const size = SHADOW_BLOB_TEXTURE_SIZE;
  const data = new Uint8Array(size * size * 4);
  const half = size / 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x + 0.5 - half) / half;
      const dy = (y + 0.5 - half) / half;
      const falloff = Math.max(0, 1 - Math.hypot(dx, dy));
      const alpha = Math.round(Math.min(1, falloff * 1.5) ** 1.5 * 255);
      const index = (y * size + x) * 4;
      data[index] = 255;
      data[index + 1] = 255;
      data[index + 2] = 255;
      data[index + 3] = alpha;
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  sharedBlobTexture = texture;
  return texture;
}

export interface ShadowBlob {
  mesh: THREE.Mesh;
  /**
   * Drives the blob from the actor's fade alpha: grows in while the actor is
   * translucent and hands over to the real castShadow at full opacity (alpha 1).
   */
  setOpacity(alpha: number): void;
}

/**
 * Soft radial ground decal that stands in for the actor's real shadow during
 * fade-in/out. Shadow maps are depth-based (binary per object), so per-object
 * shadow *opacity* is not native to Three; the decal crossfades the shadow's
 * visual presence while the real shadow is suppressed below full opacity.
 */
export function createShadowBlob(
  parent: THREE.Object3D,
  sizeX: number,
  sizeZ: number,
): ShadowBlob {
  const material = new THREE.MeshBasicMaterial({
    map: getShadowBlobTexture(),
    color: 0x000000,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  material.userData.eggTowerOwned = true;
  const mesh = new THREE.Mesh(blobGeometry, material);
  mesh.userData[SKIP_GROUP_FADE] = true;
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = SHADOW_BLOB_Y;
  mesh.scale.set(sizeX, sizeZ, 1);
  mesh.renderOrder = 1;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.visible = false;
  parent.add(mesh);
  return {
    mesh,
    setOpacity(alpha: number) {
      const clamped = clamp01(alpha);
      const opacity = clamped * SHADOW_BLOB_MAX_OPACITY;
      // At full opacity the real castShadow is active instead.
      const handoff = clamped >= 1 ? 0 : 1;
      material.opacity = opacity * handoff;
      mesh.visible = material.opacity > 0;
    },
  };
}

/**
 * Creates a per-owner opacity fader. Each source material seen under `root`
 * is cloned once (never mutating shared `world.materials` or cached GLB
 * materials) with `transparent = true` and marked `eggTowerOwned` so
 * `disposeObject` releases it at scene teardown. Shadows are suppressed while
 * translucent (the `ShadowBlob` stands in) and re-enabled at full opacity.
 * Meshes tagged `userData.skipGroupFade` (shadow decals) are left untouched.
 */
export function createGroupOpacityFader(): GroupOpacityFader {
  const clones = new WeakMap<THREE.Material, THREE.Material>();
  const owned = new WeakSet<THREE.Material>();
  const baseOpacity = new WeakMap<THREE.Material, number>();
  const baseDepthWrite = new WeakMap<THREE.Material, boolean>();
  const baseCastShadow = new WeakMap<THREE.Mesh, boolean>();

  const getClone = (source: THREE.Material): THREE.Material => {
    if (owned.has(source)) {
      return source;
    }
    let clone = clones.get(source);
    if (!clone) {
      clone = source.clone();
      clone.transparent = true;
      clone.userData = { ...source.userData, eggTowerOwned: true };
      clones.set(source, clone);
      owned.add(clone);
      baseOpacity.set(clone, clone.opacity);
      baseDepthWrite.set(clone, clone.depthWrite);
    }
    return clone;
  };

  const applyMaterial = (
    material: THREE.Material,
    alpha: number,
  ): THREE.Material => {
    const clone = getClone(material);
    clone.opacity = (baseOpacity.get(clone) ?? 1) * alpha;
    clone.depthWrite = (baseDepthWrite.get(clone) ?? true) && alpha >= 0.99;
    return clone;
  };

  return (root, rawAlpha) => {
    const alpha = clamp01(rawAlpha);
    root.traverse((object) => {
      if (
        !(object instanceof THREE.Mesh) ||
        object.userData[SKIP_GROUP_FADE] === true
      ) {
        return;
      }
      if (!baseCastShadow.has(object)) {
        baseCastShadow.set(object, object.castShadow);
      }
      const originalShadow = baseCastShadow.get(object) ?? false;
      object.castShadow = originalShadow && alpha >= 1;
      object.material = Array.isArray(object.material)
        ? object.material.map((entry) => applyMaterial(entry, alpha))
        : applyMaterial(object.material, alpha);
    });
  };
}
