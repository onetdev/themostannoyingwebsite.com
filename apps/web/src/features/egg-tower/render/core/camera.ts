import * as THREE from 'three';
import type { Vec2 } from '../../game';

const CAMERA_FOV = 42;
const NEAR = 0.1;
const FAR = 120;
const FOCUS_HEIGHT = 0.6;
const FOLLOW_SPEED = 6;
const ZOOM_HEIGHT = 11.4;
const ZOOM_DISTANCE = 12.3;
/** Smallest NDC window `groundRect` accepts, so it never collapses to a point. */
const MIN_NDC_LIMIT = 0.05;
// Camera pitch pointing at the farm: billboards use the opposite pitch so
// they stay upright facing the follow camera.
export const BILLBOARD_PITCH = -Math.atan2(
  ZOOM_HEIGHT - FOCUS_HEIGHT,
  ZOOM_DISTANCE,
);

/** Axis-aligned rectangle on the ground plane (world XZ). */
export interface GroundRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Narrows an eased follow focus. `camera` is the follow camera itself, so the
 * resolver can read the current viewport rectangle (`groundRect()`) without the
 * caller passing it in. `viewFocus` is the focus that `groundRect()` currently
 * reflects — measure offsets against *that*, never against `focus`, or the
 * clamp oscillates at frame rate.
 */
export type FocusResolver = (
  focus: Vec2,
  worker: Vec2,
  viewFocus: Vec2,
) => Vec2;

export interface FollowCamera {
  camera: THREE.PerspectiveCamera;
  resize(width: number, height: number): void;
  snapTo(target: Vec2): void;
  follow(target: Vec2, deltaSeconds: number): void;
  /**
   * Installs a focus resolver. It receives the eased focus and the worker and
   * returns where the camera should actually look, which is how the farm-edge
   * clamp keeps the view inside the map without losing the worker.
   */
  setFocusResolver(resolve: FocusResolver | null): void;
  /** Point the camera is currently looking at, on the ground plane. */
  focus(): Vec2;
  /**
   * Ground rectangle covered by the viewport. `ndcLimit` shrinks the sampled
   * window towards the screen centre: `1` is the whole viewport, `0.9` the
   * inner 90% of it. The camera only ever translates rigidly, so the rectangle
   * moves with the focus and stays the same shape for a given viewport.
   */
  groundRect(ndcLimit?: number): GroundRect;
}

function responsiveScale(width: number, height: number): number {
  return Math.max(0.9, Math.min(1.45, 620 / Math.max(width, height)));
}

const scratchWorld = new THREE.Vector3();
const scratchRay = new THREE.Vector3();

/**
 * Where the ray through an NDC point meets the ground plane (y = 0). Returns
 * `null` when the ray points at or above the horizon.
 */
function groundPoint(
  camera: THREE.PerspectiveCamera,
  ndcX: number,
  ndcY: number,
): Vec2 | null {
  scratchWorld.set(ndcX, ndcY, 0.5).unproject(camera);
  scratchRay.copy(scratchWorld).sub(camera.position);
  if (-scratchRay.y <= 1e-6) {
    return null;
  }
  const distance = camera.position.y / -scratchRay.y;
  return {
    x: camera.position.x + scratchRay.x * distance,
    z: camera.position.z + scratchRay.z * distance,
  };
}

function emptyRect(): GroundRect {
  return { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
}

function expandRect(rect: GroundRect, point: Vec2): void {
  rect.minX = Math.min(rect.minX, point.x);
  rect.maxX = Math.max(rect.maxX, point.x);
  rect.minZ = Math.min(rect.minZ, point.z);
  rect.maxZ = Math.max(rect.maxZ, point.z);
}

/**
 * Slightly zoomed, top-down follow camera. The camera keeps a fixed offset
 * from the worker and eases toward it each frame so tap-to-move and keyboard
 * movement stay centred without jitter.
 */
export function createFollowCamera(aspect = 1): FollowCamera {
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, aspect, NEAR, FAR);
  let scale = 1;
  let focus: Vec2 = { x: 0, z: 0 };
  let resolveFocus: FocusResolver | null = null;

  function apply() {
    const height = ZOOM_HEIGHT * scale;
    const distance = ZOOM_DISTANCE * scale;
    camera.position.set(focus.x, height, focus.z + distance);
    camera.lookAt(focus.x, FOCUS_HEIGHT, focus.z);
    camera.updateMatrixWorld();
  }

  /**
   * Eases the focus towards `target`, then lets the resolver narrow it.
   *
   * The resolver runs against the focus the camera matrix currently reflects
   * (the previous resolved focus), never the freshly eased one: `groundRect()`
   * reads the live camera, so mixing it with an unapplied focus mixes two
   * frames and makes the clamp oscillate at frame rate.
   */
  function moveToward(target: Vec2, deltaSeconds: number) {
    const t = 1 - Math.exp(-FOLLOW_SPEED * Math.max(deltaSeconds, 0));
    const eased = {
      x: focus.x + (target.x - focus.x) * t,
      z: focus.z + (target.z - focus.z) * t,
    };
    if (resolveFocus) {
      // `groundRect()` still reflects the pre-ease focus, so hand the resolver
      // the frame it actually describes.
      const viewFocus = { x: focus.x, z: focus.z };
      focus = resolveFocus(eased, target, viewFocus);
    } else {
      focus = eased;
    }
    apply();
  }

  apply();

  return {
    camera,
    focus() {
      return { x: focus.x, z: focus.z };
    },
    setFocusResolver(resolve) {
      resolveFocus = resolve;
      apply();
    },
    groundRect(ndcLimit = 1) {
      const limit = Math.min(1, Math.max(MIN_NDC_LIMIT, ndcLimit));
      const rect = emptyRect();
      for (const [signX, signZ] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const point = groundPoint(camera, signX * limit, signZ * limit);
        if (point) {
          expandRect(rect, point);
        }
      }
      if (!Number.isFinite(rect.minX)) {
        // The viewport is entirely above the horizon; report the focus point so
        // callers always get a usable, degenerate rectangle.
        return { minX: focus.x, maxX: focus.x, minZ: focus.z, maxZ: focus.z };
      }
      return rect;
    },
    resize(width, height) {
      scale = responsiveScale(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      apply();
    },
    snapTo(target) {
      if (resolveFocus) {
        // Snapping has no eased frame to keep: resolve straight from the target,
        // then re-apply so `groundRect()` matches the new focus immediately.
        const from = { x: target.x, z: target.z };
        focus = resolveFocus(from, target, from);
      } else {
        focus = { x: target.x, z: target.z };
      }
      apply();
    },
    follow(target, deltaSeconds) {
      moveToward(target, deltaSeconds);
    },
  };
}
