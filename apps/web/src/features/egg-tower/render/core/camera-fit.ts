import type { Vec2 } from '../../game';
import type { GroundRect } from './camera';

/**
 * Camera focus clamping for the follow camera.
 *
 * The camera is a rigid rig: it only ever translates, never rotates or zooms per
 * frame, and it projects isometrically at a fixed 45° yaw. That has two
 * consequences:
 *
 * - The ground quad under the viewport is a rhombus of the same *shape* and the
 *   same *size* at every focus position, so only its offsets from the focus
 *   matter. The projection is uniform, so there is no "narrowest slice" of ground
 *   to measure — one extent applies everywhere.
 * - The worker always stands inside the farm, and the bounds are the farm fence
 *   plus margins, so a focus clamped into the bounds keeps the worker's feet on
 *   screen. No visibility guard is needed.
 *
 * ## Why the margins are as large as the view
 *
 * The clamp keeps the *view* inside the bounds, which means the focus itself may
 * only travel within `bounds` shrunk by the view's half-extent. If a margin is
 * smaller than that half-extent, the permitted focus range stops short of the
 * fence and the camera can no longer centre on a worker standing there — it
 * parks at a limit and the worker drifts towards the screen edge. The head then
 * leaves the frame too, because the head sits above the feet.
 *
 * So each margin has to be at least the view's half-extent, plus enough to cover
 * the worker's head. `CAMERA_VIEW_MARGINS` is set from the widest supported
 * viewport with that head allowance folded in; see its doc comment.
 *
 * Margins are **world-axis** margins, not screen margins: after the yaw, "top"
 * is world -Z, not up-screen. That is deliberate — the clamp works per world axis
 * because the bounds are a world-space rectangle.
 */

/**
 * How far each bound edge extends from the farm fence, per edge, in world units.
 *
 * `left`/`bottom` are positive and extend outward along -X/+Z; `top` is measured
 * along +Z in {@link resolveViewBounds}, so a *negative* top extends the bounds
 * past the north (-Z) fence.
 *
 * These are world-axis margins, not screen margins — after the 45° yaw, `top` is
 * no longer "up the screen". The head allowance is therefore folded into every
 * edge rather than only the north one, which is what makes the mechanism
 * yaw-agnostic.
 *
 * Derivation, at `VIEW_SIZE = 14` with the 0.9 responsive scale:
 *
 * - The widest supported viewport (2560x1080) views a ground rhombus with
 *   AABB half-extent ≈ 18.9 world units on both axes. A margin below that would
 *   stop the focus short of the fence, so the camera could not centre on a
 *   worker standing there.
 * - The worker's head sits `workerHeight / tan(pitch)` ≈ 1.86 / 0.7071 ≈ 2.63
 *   world units beyond the feet along the ground normal's projection, and that
 *   offset can point along either axis once yawed, so both axes get it.
 * - 18.9 + 2.63 ≈ 21.6, rounded up to 22 so the invariant holds with slack
 *   rather than exactly on the boundary.
 *
 * Verified by the head-visibility sweep in `camera-stability.test.ts`, which
 * projects `(x, 1.86, z)` for every fence corner, fence midpoint, the farm centre
 * and the spawn point across three aspect ratios.
 */
export const CAMERA_VIEW_MARGINS = {
  top: -22,
  bottom: 22,
  right: 22,
  left: 22,
} as const;

/** Axis-aligned rectangle on the ground plane, in world units. */
export interface FocusArea {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * The viewport's ground coverage, reduced to the numbers the clamp needs.
 *
 * After the 45° yaw the visible ground is a rhombus, not a screen-aligned
 * rectangle, so this reports the **axis-aligned** half-extents of that rhombus
 * around the focus. Both are symmetric and depend only on the viewport, so the
 * metrics are focus-independent by construction.
 */
export interface ViewMetrics {
  /** Half the AABB X extent of the visible ground rhombus. */
  halfWidth: number;
  /** Half the AABB Z extent of the visible ground rhombus. */
  halfDepth: number;
}

export interface ClampFocusOptions {
  /**
   * Where the worker currently is. Not read by the clamp — it is kept in the
   * options so the scene can pass one record straight through, and because the
   * follow loop reasons about it.
   */
  worker: Vec2;
  /**
   * Where the camera would look if nothing clamped it — already eased towards
   * the worker by the follow loop. Clamping must narrow *this*, never jump
   * straight to `worker`: snapping to the raw target throws away the smoothing
   * and makes every worker step land on the camera.
   */
  focus: Vec2;
  /** Area the view should stay inside. */
  bounds: FocusArea;
  /** The viewport's ground coverage. */
  view: ViewMetrics;
}

/**
 * Expands the farm fence rectangle by {@link CAMERA_VIEW_MARGINS}.
 *
 * Deriving the bounds from the fence means a resized farm needs no camera
 * changes: the margins carry over.
 */
export function resolveViewBounds(
  farm: FocusArea,
  margins: typeof CAMERA_VIEW_MARGINS = CAMERA_VIEW_MARGINS,
): FocusArea {
  return {
    minX: farm.minX - margins.left,
    maxX: farm.maxX + margins.right,
    // `top` is measured along +Z, so a negative value reaches past the north
    // (-Z) fence.
    minZ: farm.minZ + margins.top,
    maxZ: farm.maxZ + margins.bottom,
  };
}

function clampAxis(value: number, lo: number, hi: number): number {
  // An inverted range means the view is wider than the area; centre it rather
  // than letting the clamp flap between two impossible limits. This is the only
  // mechanism that needs to handle "view wider than the farm" — the projection
  // is uniform, so once the view is centred the whole viewport is covered.
  if (lo > hi) {
    return (lo + hi) / 2;
  }
  return Math.min(hi, Math.max(lo, value));
}

/**
 * Range of focus positions that keeps the view inside `bounds`, per axis.
 * Exported for tests and for the debug overlay.
 */
export function focusLimits(
  bounds: FocusArea,
  view: ViewMetrics,
): { x: [number, number]; z: [number, number] } {
  return {
    x: [bounds.minX + view.halfWidth, bounds.maxX - view.halfWidth],
    z: [bounds.minZ + view.halfDepth, bounds.maxZ - view.halfDepth],
  };
}

/** Clamps an eased focus into the range that keeps the view inside the bounds. */
export function clampFocusToBounds({
  focus,
  bounds,
  view,
}: ClampFocusOptions): Vec2 {
  const limits = focusLimits(bounds, view);
  return {
    x: clampAxis(focus.x, limits.x[0], limits.x[1]),
    z: clampAxis(focus.z, limits.z[0], limits.z[1]),
  };
}

/**
 * Clamps the eased focus to the view bounds.
 *
 * That is the whole job now: the isometric projection has uniform coverage and a
 * worker inside the farm is always inside the clamped view, so there is nothing
 * to blend back towards the worker.
 */
export function resolveCameraFocus(options: ClampFocusOptions): Vec2 {
  return clampFocusToBounds(options);
}

/** Convenience: the ground rectangle the camera may show, for the debug overlay. */
export function boundsToRect(bounds: FocusArea): GroundRect {
  return {
    minX: bounds.minX,
    maxX: bounds.maxX,
    minZ: bounds.minZ,
    maxZ: bounds.maxZ,
  };
}
