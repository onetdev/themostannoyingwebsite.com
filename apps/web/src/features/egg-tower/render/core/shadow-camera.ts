import * as THREE from 'three';
import type { GroundRect } from './camera';

/**
 * Fits the sun's shadow camera to the part of the farm the player can actually
 * see.
 *
 * The directional light used to ship with a fixed 36×36 orthographic frustum
 * centred at `(0, 0, -2)`, which is smaller than the walkable farm (28×33) and
 * far smaller than the visible area on wide viewports (up to ~51×23). Anything
 * outside the frustum skips the shadow lookup entirely in the fragment shader
 * (`inFrustum && shadowCoord.z <= 1.0`), so shadows vanished at the edges of the
 * map instead of fading out.
 *
 * Instead of covering the whole map — which would waste most of the shadow map
 * on ground that is never on screen — the frustum is refitted every frame to:
 *
 * 1. the visible ground rectangle,
 * 2. expanded along the light direction by the tallest caster height, so
 *    shadows cast into view by off-screen buildings are still captured,
 * 3. snapped to whole shadow texels in light space, so the frustum does not
 *    crawl by sub-texel offsets while the camera follows the worker.
 */

/** Tallest caster on the farm, in world units (data centre towers). */
export const SHADOW_CASTER_HEIGHT = 7;
/** Distance of the light from the frustum centre; must exceed the frustum depth. */
const LIGHT_DISTANCE = 60;
/** Shadow camera depth padding beyond the caster volume. */
const DEPTH_MARGIN = 8;

export interface ShadowFitOptions {
  /** Visible ground rectangle, already centred on the camera focus. */
  view: GroundRect;
  /** Normalised direction pointing from the ground towards the light. */
  lightDirection: THREE.Vector3;
  /** Shadow map resolution, used for texel snapping. */
  mapSize: number;
  casterHeight?: number;
}

export interface ShadowFit {
  /** Centre of the fitted frustum on the ground plane. */
  centre: THREE.Vector3;
  /** World-space half extents of the (unsnapped) frustum, before texel padding. */
  halfX: number;
  halfY: number;
  /** Distance from the centre to the light along `lightDirection`. */
  lightDistance: number;
}

function lightBasis(lightDirection: THREE.Vector3) {
  const forward = lightDirection.clone().negate().normalize();
  const right = new THREE.Vector3()
    .crossVectors(forward, new THREE.Vector3(0, 1, 0))
    .normalize();
  const up = new THREE.Vector3().crossVectors(right, forward).normalize();
  return { right, up };
}

function groundCorners(view: GroundRect): Array<{ x: number; z: number }> {
  return [
    { x: view.minX, z: view.minZ },
    { x: view.maxX, z: view.minZ },
    { x: view.maxX, z: view.maxZ },
    { x: view.minX, z: view.maxZ },
  ];
}

/**
 * Shadow volume of the visible ground: every visible point plus the volume a
 * caster of `casterHeight` would sweep along the light direction. Casters
 * outside the viewport but up to `casterHeight` tall still land inside.
 */
function shadowVolumeCorners(
  view: GroundRect,
  lightDirection: THREE.Vector3,
  casterHeight: number,
): THREE.Vector3[] {
  const march = casterHeight / Math.max(0.15, lightDirection.y);
  const corners: THREE.Vector3[] = [];
  for (const corner of groundCorners(view)) {
    corners.push(new THREE.Vector3(corner.x, 0, corner.z));
    corners.push(
      new THREE.Vector3(
        corner.x + lightDirection.x * march,
        casterHeight,
        corner.z + lightDirection.z * march,
      ),
    );
  }
  return corners;
}

function fitExtents(
  corners: readonly THREE.Vector3[],
  right: THREE.Vector3,
  up: THREE.Vector3,
) {
  let minRight = Infinity;
  let maxRight = -Infinity;
  let minUp = Infinity;
  let maxUp = -Infinity;
  for (const corner of corners) {
    const alongRight = corner.dot(right);
    const alongUp = corner.dot(up);
    minRight = Math.min(minRight, alongRight);
    maxRight = Math.max(maxRight, alongRight);
    minUp = Math.min(minUp, alongUp);
    maxUp = Math.max(maxUp, alongUp);
  }
  return { minRight, maxRight, minUp, maxUp };
}

/**
 * Rounds the frustum up to whole texels and snaps its centre to the texel grid
 * so the sampled shadow map does not shimmer while the camera translates.
 *
 * The texel size is derived from the needed span rounded up to a whole world
 * unit first (`Math.ceil`) and then divided by the map resolution. Using the raw
 * per-frame span instead would let a sub-unit change in the view rectangle alter
 * the texel size, so the centre would jump by more than a texel frame to frame.
 */
function snapToTexels(extents: ReturnType<typeof fitExtents>, mapSize: number) {
  const width = extents.maxRight - extents.minRight;
  const height = extents.maxUp - extents.minUp;
  const longest = Math.max(width, height, 1e-3);
  const span = Math.ceil(longest);
  const texel = span / Math.max(1, mapSize);
  const centreRight = (extents.minRight + extents.maxRight) / 2;
  const centreUp = (extents.minUp + extents.maxUp) / 2;
  const snappedRight = Math.round(centreRight / texel) * texel;
  const snappedUp = Math.round(centreUp / texel) * texel;
  // Pad outwards by a texel so rounding can never clip a caster.
  const half = Math.ceil(span / 2 / texel) * texel + texel;
  return { snappedRight, snappedUp, half, texel };
}

/**
 * Pure fit calculation. Returns the frustum description; applying it to the
 * light and its shadow camera is the caller's job (`applyShadowFit`).
 */
export function fitShadowCamera({
  view,
  lightDirection,
  mapSize,
  casterHeight = SHADOW_CASTER_HEIGHT,
}: ShadowFitOptions): ShadowFit {
  const direction = lightDirection.clone().normalize();
  const { right, up } = lightBasis(direction);
  const corners = shadowVolumeCorners(view, direction, casterHeight);
  const extents = fitExtents(corners, right, up);
  const { snappedRight, snappedUp, half } = snapToTexels(extents, mapSize);

  // Rebuild the world-space centre from the light-space centre. The light basis
  // is orthonormal, so the inverse rotation is the transpose.
  const centre = new THREE.Vector3()
    .addScaledVector(right, snappedRight)
    .addScaledVector(up, snappedUp);

  return {
    centre,
    halfX: half,
    halfY: half,
    lightDistance: LIGHT_DISTANCE,
  };
}

/**
 * Approximate ground footprint of a fitted frustum, for the debug overlay only.
 *
 * The frustum lives in light space, so its true ground footprint is a rotated
 * quadrilateral; this returns the world-aligned square that bounds it, which is
 * enough to eyeball that the shadow camera is tracking the view.
 */
export function groundRectOfFit(fit: ShadowFit): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  const reach = fit.halfX;
  return {
    minX: fit.centre.x - reach,
    maxX: fit.centre.x + reach,
    minZ: fit.centre.z - reach,
    maxZ: fit.centre.z + reach,
  };
}

/** Applies a fit to a directional light and its shadow camera. */
export function applyShadowFit(
  light: THREE.DirectionalLight,
  fit: ShadowFit,
  lightDirection: THREE.Vector3,
): void {
  const direction = lightDirection.clone().normalize();
  light.position.copy(fit.centre).addScaledVector(direction, fit.lightDistance);
  light.target.position.copy(fit.centre);
  light.target.updateMatrixWorld();

  // Depth range spans the caster volume: the frustum is a box of half-extent
  // `half` around the centre, so its diagonal is the worst-case offset.
  const reach =
    Math.hypot(fit.halfX, fit.halfY) + SHADOW_CASTER_HEIGHT + DEPTH_MARGIN;
  const shadowCamera = light.shadow.camera;
  shadowCamera.left = -fit.halfX;
  shadowCamera.right = fit.halfX;
  shadowCamera.top = fit.halfY;
  shadowCamera.bottom = -fit.halfY;
  shadowCamera.near = Math.max(0.1, fit.lightDistance - reach);
  shadowCamera.far = fit.lightDistance + reach;
  // Directional shadow cameras keep their projection until three rebuilds the
  // shadow map, which only happens once at creation time. Recomputing it here
  // is what makes the per-frame refit take effect.
  shadowCamera.updateProjectionMatrix();
}
