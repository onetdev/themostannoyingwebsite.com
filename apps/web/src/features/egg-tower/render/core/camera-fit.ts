import type { Vec2 } from '../../game';
import type { GroundRect } from './camera';

/**
 * Camera focus clamping for the follow camera.
 *
 * The farm is narrower than the viewport on landscape screens: at 1920×1080 the
 * camera sees ~38 world units of width while the walkable farm is only 28 wide.
 * Centring the worker therefore always shows ground outside the authored map,
 * and a naive "keep the view inside the map" clamp would push the worker off
 * screen near the fences.
 *
 * The clamp therefore works per axis:
 *
 * - When the viewport extent is smaller than the area on that axis there is
 *   slack, so the focus is clamped to keep the view inside the area.
 * - When the viewport is as wide as (or wider than) the area there is no slack
 *   at all, so the axis is left free and the camera simply follows the worker.
 *
 * A final guard keeps the worker on screen: when the clamped focus pushes the
 * worker past {@link MAX_WORKER_SCREEN_FRACTION} of the half-viewport, the focus
 * is blended back towards the worker until it is back inside. That keeps the
 * player visible at every aspect ratio without hand-tuned per-device constants.
 */

/** Fraction of the half-viewport the worker may reach before the guard pulls back. */
export const MAX_WORKER_SCREEN_FRACTION = 0.85;

/** Iterations of the blend search in `keepWorkerVisible`; each halves the bracket. */
const GUARD_ITERATIONS = 8;

export interface FocusArea {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Visible ground rectangle as offsets from the camera focus. The camera only
 * ever translates rigidly, so these offsets are constant for a given viewport
 * and are what every calculation below works in — passing absolute rectangles
 * around invites mixing the "view at the worker" and "view at the focus" frames.
 */
export type ViewOffsets = GroundRect;

export interface ClampFocusOptions {
  /** Where the worker currently is. */
  worker: Vec2;
  /**
   * Where the camera would look if nothing clamped it — already eased towards
   * the worker by the follow loop. Clamping must narrow *this*, never jump
   * straight to `worker`: snapping to the raw target on a free axis throws away
   * the smoothing and makes every worker step land on the camera.
   */
  focus: Vec2;
  /** Visible ground rectangle relative to the focus. */
  offsets: ViewOffsets;
  /** Area the view should stay inside where the viewport has slack. */
  area: FocusArea;
}

/** Converts an absolute ground rectangle into focus-relative offsets. */
export function toViewOffsets(view: GroundRect, focus: Vec2): ViewOffsets {
  return {
    minX: view.minX - focus.x,
    maxX: view.maxX - focus.x,
    minZ: view.minZ - focus.z,
    maxZ: view.maxZ - focus.z,
  };
}

function clampAxis(value: number, lo: number, hi: number): number {
  if (lo > hi) {
    return (lo + hi) / 2;
  }
  return Math.min(hi, Math.max(lo, value));
}

/**
 * Range the focus may occupy on one axis so the view stays inside
 * `[areaLo, areaHi]`. Returns `null` when the view is wider than the area,
 * i.e. there is no slack and the axis must follow freely.
 */
function axisSlack(
  min: number,
  max: number,
  areaLo: number,
  areaHi: number,
): [number, number] | null {
  const lo = areaLo - min;
  const hi = areaHi - max;
  return lo > hi ? null : [lo, hi];
}

/**
 * Clamps an eased focus so the view stays inside the area.
 *
 * On an axis with slack the focus is clamped into the allowed range; on an axis
 * without slack (the view is wider than the farm) the eased focus passes through
 * untouched so the camera keeps following smoothly.
 */
export function clampFocusToArea({
  focus,
  offsets,
  area,
}: ClampFocusOptions): Vec2 {
  const xSlack = axisSlack(offsets.minX, offsets.maxX, area.minX, area.maxX);
  const zSlack = axisSlack(offsets.minZ, offsets.maxZ, area.minZ, area.maxZ);
  return {
    x: xSlack ? clampAxis(focus.x, xSlack[0], xSlack[1]) : focus.x,
    z: zSlack ? clampAxis(focus.z, zSlack[0], zSlack[1]) : focus.z,
  };
}

/**
 * How far the worker sits from the focus, as a fraction of the half-viewport,
 * per axis. `±1` means the worker is exactly at the screen edge, `0` that it is
 * centred. The rectangle is not symmetric around the focus: the near (south)
 * edge is much closer than the far (north) edge because of the camera pitch.
 */
export function workerScreenFraction(
  worker: Vec2,
  focus: Vec2,
  offsets: ViewOffsets,
): { x: number; z: number } {
  const fraction = (delta: number, back: number, forward: number) => {
    if (delta < 0) {
      return back > 1e-6 ? delta / back : -Infinity;
    }
    return forward > 1e-6 ? delta / forward : Infinity;
  };
  return {
    x: fraction(worker.x - focus.x, -offsets.minX, offsets.maxX),
    z: fraction(worker.z - focus.z, -offsets.minZ, offsets.maxZ),
  };
}

/**
 * Blends `focus` back towards `worker` just far enough that the worker sits
 * inside {@link MAX_WORKER_SCREEN_FRACTION} of the half-viewport. Returns the
 * focus unchanged when the worker is already visible.
 */
export function keepWorkerVisible(
  worker: Vec2,
  focus: Vec2,
  offsets: ViewOffsets,
  maxFraction = MAX_WORKER_SCREEN_FRACTION,
): Vec2 {
  const isVisible = (candidate: Vec2) => {
    const fraction = workerScreenFraction(worker, candidate, offsets);
    return (
      Math.abs(fraction.x) <= maxFraction && Math.abs(fraction.z) <= maxFraction
    );
  };

  if (isVisible(focus)) {
    return focus;
  }

  // Find the smallest blend towards the worker that restores visibility.
  // `worker` itself is always visible, so the bracket always converges.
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

/** Applies {@link clampFocusToArea} then {@link keepWorkerVisible}. */
export function resolveCameraFocus(options: ClampFocusOptions): Vec2 {
  const clamped = clampFocusToArea(options);
  return keepWorkerVisible(options.worker, clamped, options.offsets);
}
