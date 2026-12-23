import * as THREE from 'three';
import type { Vec2 } from '../../game';
import type { ViewMetrics } from './camera-fit';

const CAMERA_FOV = 42;
const NEAR = 0.1;
const FAR = 120;
const FOCUS_HEIGHT = 0.6;
const FOLLOW_SPEED = 6;
const ZOOM_HEIGHT = 11.4;
const ZOOM_DISTANCE = 12.3;
/** Smallest NDC window `groundRect` accepts, so it never collapses to a point. */
const MIN_NDC_LIMIT = 0.05;
/** Floor for the clamp's view half-width, so a degenerate view cannot divide by zero. */
const MIN_VIEW_HALF_WIDTH = 0.01;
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
 * Narrows an eased follow focus. The resolver reads the camera's own view
 * metrics (`viewMetrics()`) rather than being handed a pre-measured rectangle —
 * that indirection is what previously let two frames get mixed.
 */
export type FocusResolver = (focus: Vec2, worker: Vec2) => Vec2;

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
  /**
   * Coverage metrics for the camera clamp: half-width at the bottom (nearest)
   * screen row, plus the far/near ground offsets on the centre column.
   *
   * Measuring the width at the bottom row is deliberate — the perspective
   * projection makes that the narrowest slice of ground, so a clamp built on it
   * cannot overscan on the rows nearest the player.
   */
  viewMetrics(): ViewMetrics;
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
   * The resolver reads `viewMetrics()`, which depends only on the viewport size
   * and the camera pitch — not on the focus — so there is no frame to mix up.
   */
  function moveToward(target: Vec2, deltaSeconds: number) {
    const t = 1 - Math.exp(-FOLLOW_SPEED * Math.max(deltaSeconds, 0));
    const eased = {
      x: focus.x + (target.x - focus.x) * t,
      z: focus.z + (target.z - focus.z) * t,
    };
    focus = resolveFocus ? resolveFocus(eased, target) : eased;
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
    viewMetrics() {
      // Width at the bottom (nearest) row: the narrowest slice of ground.
      const bottomLeft = groundPoint(camera, -1, -1);
      const bottomRight = groundPoint(camera, 1, -1);
      // Depth on the centre column, which has no horizontal perspective spread.
      const topCentre = groundPoint(camera, 0, 1);
      const left = bottomLeft ?? { x: focus.x - 1, z: focus.z };
      const right = bottomRight ?? { x: focus.x + 1, z: focus.z };
      const far = topCentre ?? { x: focus.x, z: focus.z - 1 };
      return {
        // Symmetric by construction: take the wider side so neither edge clips.
        halfWidth: Math.max(
          focus.x - left.x,
          right.x - focus.x,
          MIN_VIEW_HALF_WIDTH,
        ),
        farZ: far.z - focus.z,
        nearZ: left.z - focus.z,
      };
    },
    resize(width, height) {
      scale = responsiveScale(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      apply();
    },
    snapTo(target) {
      focus = resolveFocus
        ? resolveFocus({ x: target.x, z: target.z }, target)
        : { x: target.x, z: target.z };
      apply();
    },
    follow(target, deltaSeconds) {
      moveToward(target, deltaSeconds);
    },
  };
}
