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

/**
 * Eased model scale for a fade alpha. The actor's real shadow map tracks the
 * scaled mesh, so scaling the ground-anchored model from ~0 up to full size
 * makes its real shadow grow in continuously — no binary castShadow handoff,
 * no pop. At full opacity the scale is exactly 1 (shadow unperturbed).
 */
export function getFadeScale(alpha: number): number {
  const t = clamp01(alpha);
  return t * t * (3 - 2 * t);
}

/**
 * Creates a per-owner opacity fader. Each source material seen under `root`
 * is cloned once (never mutating shared `world.materials` or cached GLB
 * materials) with `transparent = true` and marked `eggTowerOwned` so
 * `disposeObject` releases it at scene teardown. Real shadows stay enabled:
 * the sync sites pair this with `getFadeScale` so the shadow scales in too.
 */
export function createGroupOpacityFader(): GroupOpacityFader {
  const clones = new WeakMap<THREE.Material, THREE.Material>();
  const owned = new WeakSet<THREE.Material>();
  const baseOpacity = new WeakMap<THREE.Material, number>();
  const baseDepthWrite = new WeakMap<THREE.Material, boolean>();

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
      if (!(object instanceof THREE.Mesh)) {
        return;
      }
      object.material = Array.isArray(object.material)
        ? object.material.map((entry) => applyMaterial(entry, alpha))
        : applyMaterial(object.material, alpha);
    });
  };
}
