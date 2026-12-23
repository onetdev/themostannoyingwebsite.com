import type { Vec2 } from '../../game';
import type { GroundRect } from './camera';

/**
 * Camera focus clamping for the follow camera.
 *
 * The camera is a rigid rig: it only ever translates, never rotates or zooms per
 * frame. That means the ground quad under the viewport has the same *shape* at
 * every focus position, and only its offsets from the focus matter.
 *
 * Bounds are authored as margins around the farm fence line (`FARM_BOUNDS`) so
 * they survive a farm resize: growing the farm grows the camera's range with it.
 *
 * ## Where each edge is measured
 *
 * The projection is not uniform across the screen. Looking down at a pitch, the
 * bottom (nearest) row of the screen covers the *narrowest* slice of ground and
 * the top (farthest) row the widest — a 16:9 view is ~7.4 units half-width at the
 * bottom but ~19 at the top. So:
 *
 * - **Left/right** are measured at the **bottom screen row**, the tightest slice.
 *   Measuring at the top would let the sides overscan on the rows nearest the
 *   player, which is exactly where it is most visible.
 * - **Top/bottom** are measured on the **vertical centre column**. Depth does not
 *   suffer from the horizontal perspective spread, and the centre column is the
 *   representative slice for it.
 *
 * ## Visibility guard
 *
 * The bounds alone can push the worker past the screen edge when a margin is
 * tighter than the viewport needs. {@link keepWorkerVisible} then blends the
 * focus back towards the worker just far enough to keep it on screen, so the
 * player is never lost. The guard is the final authority: where it engages, it
 * overrides the authored bound.
 */

/**
 * How far past the farm fence the camera's view may reach, per edge.
 *
 * Positive means "this far outside the fence"; `top` is intentionally *inside*
 * the farm (2 units), so the north edge crops slightly. The visibility guard
 * resolves that to the fence line in practice.
 */
export const CAMERA_VIEW_MARGINS = {
  top: 2,
  bottom: 3,
  right: 5,
  left: 8,
} as const;

/**
 * Fraction of the half-viewport the worker may reach before the guard pulls the
 * camera back. `1` means the worker may sit exactly on the screen edge but never
 * past it.
 */
export const MAX_WORKER_SCREEN_FRACTION = 1;

/** Iterations of the blend search in `keepWorkerVisible`; each halves the bracket. */
const GUARD_ITERATIONS = 8;

/** Axis-aligned rectangle on the ground plane, in world units. */
export interface FocusArea {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * The viewport's ground coverage, reduced to the three numbers the clamp needs.
 *
 * X is symmetric because it is sampled at the bottom row (see the module docs).
 * Z is asymmetric because of the camera pitch: the near edge is far closer to the
 * focus than the far edge.
 */
export interface ViewMetrics {
  /** Half-width of the visible ground at the bottom (nearest) screen row. */
  halfWidth: number;
  /** Ground offset from the focus to the far (north) screen edge; negative. */
  farZ: number;
  /** Ground offset from the focus to the near (south) screen edge; positive. */
  nearZ: number;
}

export interface ClampFocusOptions {
  /** Where the worker currently is. */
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
    // `top` is a margin *into* the farm, so it adds to minZ rather than
    // subtracting; `bottom` extends past maxZ.
    minZ: farm.minZ + margins.top,
    maxZ: farm.maxZ + margins.bottom,
  };
}

function clampAxis(value: number, lo: number, hi: number): number {
  // An inverted range means the view is wider than the area; centre it rather
  // than letting the clamp flap between two impossible limits.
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
    z: [bounds.minZ - view.farZ, bounds.maxZ - view.nearZ],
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
 * How far the worker sits from the focus, as a fraction of the half-viewport,
 * per axis. `±1` is the screen edge, `0` is centred.
 */
export function workerScreenFraction(
  worker: Vec2,
  focus: Vec2,
  view: ViewMetrics,
): { x: number; z: number } {
  const fraction = (delta: number, back: number, forward: number) => {
    if (delta < 0) {
      return back > 1e-6 ? delta / back : -Infinity;
    }
    return forward > 1e-6 ? delta / forward : Infinity;
  };
  return {
    // `farZ` is negative, so the northward half-extent is its magnitude.
    x: fraction(worker.x - focus.x, view.halfWidth, view.halfWidth),
    z: fraction(worker.z - focus.z, -view.farZ, view.nearZ),
  };
}

/**
 * Blends `focus` back towards `worker` just far enough that the worker sits
 * within {@link MAX_WORKER_SCREEN_FRACTION} of the half-viewport. Returns the
 * focus unchanged when the worker is already visible.
 */
export function keepWorkerVisible(
  worker: Vec2,
  focus: Vec2,
  view: ViewMetrics,
  maxFraction = MAX_WORKER_SCREEN_FRACTION,
): Vec2 {
  const isVisible = (candidate: Vec2) => {
    const fraction = workerScreenFraction(worker, candidate, view);
    return (
      Math.abs(fraction.x) <= maxFraction && Math.abs(fraction.z) <= maxFraction
    );
  };

  if (isVisible(focus)) {
    return focus;
  }

  // Find the smallest blend towards the worker that restores visibility.
  // The worker's own position is always visible, so the bracket converges.
  const blend = (t: number): Vec2 => ({
    x: focus.x + (worker.x - focus.x) * t,
    z: focus.z + (worker.z - focus.z) * t,
  });
  let lo = 0;
  let hi = 1;
  let best = blend(1);
  for (let step = 0; step < GUARD_ITERATIONS; step += 1) {
    const t = (lo + hi) / 2;
    if (isVisible(blend(t))) {
      hi = t;
      best = blend(t);
    } else {
      lo = t;
    }
  }
  return best;
}

/** Clamps to the view bounds, then guarantees the worker stays on screen. */
export function resolveCameraFocus(options: ClampFocusOptions): Vec2 {
  const clamped = clampFocusToBounds(options);
  return keepWorkerVisible(options.worker, clamped, options.view);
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
