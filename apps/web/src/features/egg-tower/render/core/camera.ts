import * as THREE from 'three';
import type { Vec2 } from '../../game';
import type { ViewMetrics } from './camera-fit';

/**
 * Isometric pitch: the elevation at which the ground reads with the same
 * foreshortening on both axes.
 *
 * The rig offsets itself by the *rise* it actually travels — `height` up but
 * aiming at `FOCUS_HEIGHT` — so the horizontal offset is `(height - FOCUS_HEIGHT)
 * * sqrt(2)`. Taking it from the full height instead would aim the camera
 * shallower than the ratio implies (34.636 deg rather than 35.264).
 */
const ISO_PITCH = Math.atan(1 / Math.SQRT2);

/**
 * Camera yaw around the vertical axis: the map grid runs diagonally on screen.
 *
 * Negative rotates the rig towards the south-west, so the camera looks
 * north-east across the farm and the grid reads as a diamond.
 */
export const ISO_YAW = -Math.PI / 4;

const NEAR = 0.1;
// The orthographic rig stands ~2.4x further from the farm than the old
// perspective camera did, so the far plane is generous: the forest belts and the
// outlying decor must still fit behind the focus.
const FAR = 220;
const FOCUS_HEIGHT = 0.6;
const FOLLOW_SPEED = 6;
/** Vertical camera offset above the focus, before `responsiveScale()`. */
const CAMERA_HEIGHT = 26;
/**
 * Vertical world-space extent of the frustum (`top - bottom`) at scale 1.
 *
 * At 45° yaw the ground footprint is a rotated diamond, so its *axis-aligned*
 * extent is the diamond's diagonal, not the frustum width: each side grows to
 * roughly `(halfWidth + halfDepth) / sqrt(2)` past the focus. Measured across
 * 1920x1080 / 900x1200 / 2560x1080 (scale 0.9, so 0.9x these numbers):
 *
 * - `VIEW_SIZE = 21` gave 46.9 / 33.2 / 54.8 world units across, against a
 *   28 x 33 farm — the island swam in its own frame and read as a field, not a
 *   diorama.
 * - `VIEW_SIZE = 14` gives 31.3 / 22.1 / 36.6 across (34.7 / 24.6 / 40.6 before
 *   the 0.9 responsive scale), which keeps the island edges in view at 16:9 and
 *   still shows enough of it to orient.
 */
const VIEW_SIZE = 14;
/** Smallest NDC window `groundRect` accepts, so it never collapses to a point. */
const MIN_NDC_LIMIT = 0.05;
/** Floor for the clamp's view half-extents, so a degenerate view cannot divide by zero. */
const MIN_VIEW_HALF_WIDTH = 0.01;
// Billboards pitch back by the camera pitch so they stay upright facing the rig.
export const BILLBOARD_PITCH = -ISO_PITCH;
/** Yaw billboards need so they face the camera rather than the world axes. */
export const BILLBOARD_YAW = ISO_YAW;
/**
 * Euler order every billboard must use.
 *
 * three.js defaults to `XYZ`, which applies the yaw *after* the pitch, so a yawed
 * camera sees the sprite both turned and rolled — measured at the production rig
 * (`BILLBOARD_YAW = -PI/4`), `XYZ` leaves 12.2° of facing error and 25.5° of
 * screen roll. `YXZ` yaws first and then pitches in the camera's own frame, which
 * is exactly what a billboard needs: 0.0° error and 0.0° roll.
 *
 * Both orders are identical at yaw 0, which is why this was invisible before the
 * isometric yaw landed. Sprites that are deliberately flat (stations, pond
 * decals) rotate `-PI/2` as ground decals and do not use this.
 */
export const BILLBOARD_ORDER = 'YXZ' as const;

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
  /**
   * Orthographic rig: the projection is uniform, so the ground coverage has the
   * same size at every focus and only the aim height skews it slightly.
   */
  camera: THREE.OrthographicCamera;
  resize(width: number, height: number): void;
  snapTo(target: Vec2): void;
  follow(target: Vec2, deltaSeconds: number): void;
  /**
   * Installs a focus resolver. It receives the eased focus and the worker and
   * returns where the camera should actually look, which is how the farm-edge
   * clamp keeps the view inside the map.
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
   * Coverage metrics for the camera clamp: the axis-aligned half-extents of the
   * visible ground rhombus around the focus.
   *
   * The 45° yaw makes the ground footprint a diamond whose corners are not
   * axis-aligned, so a single width plus asymmetric near/far depths no longer
   * describes it. Both halves are symmetric and per-axis, which is what the
   * per-axis clamp needs. They depend only on the viewport, so they are
   * focus-independent by construction.
   */
  viewMetrics(): ViewMetrics;
}

function responsiveScale(width: number, height: number): number {
  return Math.max(0.9, Math.min(1.45, 620 / Math.max(width, height)));
}

const scratchNear = new THREE.Vector3();
const scratchFar = new THREE.Vector3();
const scratchRay = new THREE.Vector3();

/**
 * Where the ray through an NDC point meets the ground plane (y = 0). Returns
 * `null` when the ray points at or above the horizon.
 *
 * Unprojecting is the accurate way to sample the ground: the rig aims at
 * `FOCUS_HEIGHT` above the ground, so the visible rectangle is not perfectly
 * symmetric about the focus and a closed-form rectangle would drift. Two
 * unprojections reconstruct the ray, which is the shape that also works under
 * orthographic projection — there the rays are parallel, so their origin cannot
 * be the camera position.
 */
function groundPoint(
  camera: THREE.Camera,
  ndcX: number,
  ndcY: number,
): Vec2 | null {
  scratchNear.set(ndcX, ndcY, -1).unproject(camera);
  scratchFar.set(ndcX, ndcY, 1).unproject(camera);
  scratchRay.copy(scratchFar).sub(scratchNear);
  if (-scratchRay.y <= 1e-6) {
    return null;
  }
  const distance = scratchNear.y / -scratchRay.y;
  return {
    x: scratchNear.x + scratchRay.x * distance,
    z: scratchNear.z + scratchRay.z * distance,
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
 * Slightly zoomed, top-down follow camera on a true isometric rig. The camera
 * keeps a fixed offset from the worker and eases toward it each frame so
 * tap-to-move and keyboard movement stay centred without jitter.
 */
export function createFollowCamera(aspect = 1): FollowCamera {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, NEAR, FAR);
  let scale = 1;
  let viewAspect = aspect;
  let focus: Vec2 = { x: 0, z: 0 };
  let resolveFocus: FocusResolver | null = null;

  function apply() {
    // Orthographic frustum: a fixed world-space window, so zoom is expressed by
    // the window size rather than by the camera distance.
    const halfHeight = (VIEW_SIZE * scale) / 2;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.right = halfHeight * viewAspect;
    camera.left = -halfHeight * viewAspect;
    camera.updateProjectionMatrix();
    // The offset is taken from the *rise* the look direction covers
    // (`height - FOCUS_HEIGHT`), because the camera aims at `FOCUS_HEIGHT` rather
    // than the ground plane. `rise` up and `rise * sqrt(2)` back makes the look
    // direction exactly isometric, while the aim point keeps the small downward
    // bias the framing has always had.
    //
    // The horizontal part is then rotated by `ISO_YAW` about Y. Rotating around
    // the vertical axis leaves the elevation untouched, so the pitch survives the
    // yaw exactly; only the compass direction of the offset changes.
    const height = CAMERA_HEIGHT * scale;
    const rise = height - FOCUS_HEIGHT;
    const distance = rise * Math.SQRT2;
    camera.position.set(
      focus.x + distance * Math.sin(ISO_YAW),
      height,
      focus.z + distance * Math.cos(ISO_YAW),
    );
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
      // The ground footprint is a rhombus under the yaw, so its four corners are
      // not axis-aligned. Sample all four and take the AABB half-extents: the
      // clamp works per world axis, and a symmetric half-extent per axis is
      // exactly what keeps the rhombus inside the bounds.
      //
      // Deriving the numbers from the projected corners (rather than a closed
      // form) keeps them honest about the `FOCUS_HEIGHT` aim bias, which shifts
      // the rhombus off-centre from the focus.
      const rect = emptyRect();
      for (const [signX, signZ] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const point = groundPoint(camera, signX, signZ);
        if (point) {
          expandRect(rect, point);
        }
      }
      if (!Number.isFinite(rect.minX)) {
        return {
          halfWidth: MIN_VIEW_HALF_WIDTH,
          halfDepth: MIN_VIEW_HALF_WIDTH,
        };
      }
      // Symmetric by construction: take the wider side of each axis so neither
      // edge clips once the clamp centres the view on the focus.
      return {
        halfWidth: Math.max(
          focus.x - rect.minX,
          rect.maxX - focus.x,
          MIN_VIEW_HALF_WIDTH,
        ),
        halfDepth: Math.max(
          focus.z - rect.minZ,
          rect.maxZ - focus.z,
          MIN_VIEW_HALF_WIDTH,
        ),
      };
    },
    resize(width, height) {
      scale = responsiveScale(width, height);
      viewAspect = width / height;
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
