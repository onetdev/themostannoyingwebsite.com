import * as THREE from 'three';
import { EGG_TOWER_CONFIG } from '#/config';
import type { SurfaceMap } from '#/game';

/**
 * Static shadow frustum for the v2 camera: sized once for the whole island at
 * max zoom-out (plus the tallest caster) and only recomputed when the sun
 * direction changes, so it never clips while panning/zooming and costs no
 * per-frame refit math.
 *
 * The directional light is positioned along the current sun direction from the
 * island centre; the frustum extents are an axis-aligned box in light space
 * large enough to contain the island footprint and caster volume at any sun
 * azimuth.
 */

/** Tallest caster on the farm, in world units (data centre towers). */
const shadowConfig = EGG_TOWER_CONFIG.render.shadow;

export const SHADOW_CASTER_HEIGHT = shadowConfig.casterHeight;
/** Distance of the light from the island centre; must exceed the frustum depth. */
const LIGHT_DISTANCE = shadowConfig.lightDistance;
/** Shadow map padding around the caster volume. */
const FRUSTUM_MARGIN = shadowConfig.frustumMargin;

export interface ShadowFrustum {
  /** Fixed light-space half extents that cover the island + casters. */
  halfExtent: number;
  /** Island centre on the ground plane. */
  centreX: number;
  centreZ: number;
  /** Depth of the shadow camera frustum along the light direction. */
  depth: number;
}

/** Builds the static frustum extents for a surface map's footprint. */
export function computeShadowFrustum(map: SurfaceMap): ShadowFrustum {
  const { minTX, maxTX, minTZ, maxTZ } = map.bounds;
  const width = maxTX - minTX;
  const depth = maxTZ - minTZ;
  // Worst-case light-space half extent: the footprint's half diagonal plus the
  // caster volume swept along the light, so every azimuth fits one box.
  const halfDiagonal = Math.hypot(width, depth) / 2;
  return {
    halfExtent: halfDiagonal + SHADOW_CASTER_HEIGHT + FRUSTUM_MARGIN,
    centreX: (minTX + maxTX) / 2,
    centreZ: (minTZ + maxTZ) / 2,
    depth: halfDiagonal * 2 + SHADOW_CASTER_HEIGHT * 2 + FRUSTUM_MARGIN * 2,
  };
}

/**
 * Applies the static frustum and the current sun direction to the light.
 * Cheap: only updates matrices; the frustum extents never change per frame.
 */
export function applyShadowLight(
  light: THREE.DirectionalLight,
  frustum: ShadowFrustum,
  lightDirection: readonly [number, number, number],
): void {
  const dir = new THREE.Vector3(...lightDirection);
  if (dir.lengthSq() < 1e-6) {
    dir.set(0, 1, 0);
  }
  dir.normalize();
  light.target.position.set(frustum.centreX, 0, frustum.centreZ);
  light.position.set(
    frustum.centreX + dir.x * LIGHT_DISTANCE,
    dir.y * LIGHT_DISTANCE,
    frustum.centreZ + dir.z * LIGHT_DISTANCE,
  );
  light.target.updateMatrixWorld();
  light.updateMatrixWorld();

  const shadowCamera = light.shadow.camera;
  shadowCamera.left = -frustum.halfExtent;
  shadowCamera.right = frustum.halfExtent;
  shadowCamera.top = frustum.halfExtent;
  shadowCamera.bottom = -frustum.halfExtent;
  shadowCamera.near = 1;
  shadowCamera.far = LIGHT_DISTANCE * 2 + frustum.depth;
  shadowCamera.updateProjectionMatrix();
}

/** Ground rectangle the static frustum covers, for the debug overlay. */
export function shadowFrustumFootprint(frustum: ShadowFrustum): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  return {
    minX: frustum.centreX - frustum.halfExtent,
    maxX: frustum.centreX + frustum.halfExtent,
    minZ: frustum.centreZ - frustum.halfExtent,
    maxZ: frustum.centreZ + frustum.halfExtent,
  };
}
