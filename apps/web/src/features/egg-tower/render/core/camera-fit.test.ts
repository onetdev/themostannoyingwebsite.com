import { createFollowCamera } from './camera';
import {
  CAMERA_VIEW_MARGINS,
  clampFocusToBounds,
  type FocusArea,
  focusLimits,
  keepWorkerVisible,
  MAX_WORKER_SCREEN_FRACTION,
  resolveCameraFocus,
  resolveViewBounds,
  type ViewMetrics,
  workerScreenFraction,
} from './camera-fit';

/** Walkable farm: `FARM_TILE_BOUNDS` (the fence line). */
const FARM = { minX: -14, maxX: 14, minZ: -10, maxZ: 23 };
/** Camera bounds derived from the fence, exactly as the scene composes them. */
const BOUNDS = resolveViewBounds(FARM);

/**
 * The viewport's ground coverage as the clamp measures it. `viewMetrics()` only
 * depends on the viewport and the camera pitch, so this is stable for every
 * worker position.
 */
function viewFor(width: number, height: number): ViewMetrics {
  const follow = createFollowCamera();
  follow.resize(width, height);
  return follow.viewMetrics();
}

/** Synthetic view used by the pure-clamp tests: 10 wide, 4 north, 6 south. */
const VIEW = { halfWidth: 10, farZ: -4, nearZ: 6 };

describe('resolveViewBounds', () => {
  it('adds the top margin into the farm and extends the other three outward', () => {
    expect(BOUNDS).toEqual({ minX: -22, maxX: 19, minZ: -8, maxZ: 26 });
    // `top` is a margin INTO the farm, so it moves minZ north (towards zero)
    // instead of extending past the fence.
    expect(BOUNDS.minZ).toBe(FARM.minZ + CAMERA_VIEW_MARGINS.top);
    expect(BOUNDS.minX).toBe(FARM.minX - CAMERA_VIEW_MARGINS.left);
    expect(BOUNDS.maxX).toBe(FARM.maxX + CAMERA_VIEW_MARGINS.right);
    expect(BOUNDS.maxZ).toBe(FARM.maxZ + CAMERA_VIEW_MARGINS.bottom);
  });

  it('carries the margins over to a resized farm', () => {
    const bigger: FocusArea = { minX: -30, maxX: 30, minZ: -20, maxZ: 40 };
    const grown = resolveViewBounds(bigger);
    expect(grown).toEqual({ minX: -38, maxX: 35, minZ: -18, maxZ: 43 });
    // Stated as margins rather than literals: a farm change must not need a
    // camera change.
    expect(bigger.minX - grown.minX).toBe(CAMERA_VIEW_MARGINS.left);
    expect(grown.maxX - bigger.maxX).toBe(CAMERA_VIEW_MARGINS.right);
    expect(grown.minZ - bigger.minZ).toBe(CAMERA_VIEW_MARGINS.top);
    expect(grown.maxZ - bigger.maxZ).toBe(CAMERA_VIEW_MARGINS.bottom);
  });
});

describe('focusLimits', () => {
  it('uses halfWidth on x and treats farZ/nearZ asymmetrically on z', () => {
    const view = { halfWidth: 7.4, farZ: -17, nearZ: 5.6 };
    const limits = focusLimits(BOUNDS, view);
    expect(limits.x).toEqual([-14.6, 11.6]);
    // farZ is negative, so the northward room is its magnitude; nearZ is
    // subtracted on the south side. The two sides are deliberately unequal.
    expect(limits.z[0]).toBeCloseTo(9, 10);
    expect(limits.z[1]).toBeCloseTo(20.4, 10);
    expect(limits.z[0] - BOUNDS.minZ).toBeCloseTo(Math.abs(view.farZ), 10);
    expect(BOUNDS.maxZ - limits.z[1]).toBeCloseTo(view.nearZ, 10);
    expect(Math.abs(view.farZ)).not.toBeCloseTo(view.nearZ, 1);
  });
});

describe('clampFocusToBounds', () => {
  it('clamps an axis with slack so the view stays inside the bounds', () => {
    const view = { halfWidth: 8, farZ: -5, nearZ: 5 };
    const bounds = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };
    const focus = clampFocusToBounds({
      worker: { x: 14, z: 19 },
      focus: { x: 14, z: 19 },
      bounds,
      view,
    });
    // Slack is 12 on x and 15 on z, so the focus cannot go further.
    expect(focus.x).toBe(12);
    expect(focus.z).toBe(15);
    expect(focus.x + view.halfWidth).toBe(bounds.maxX);
    expect(focus.z + view.nearZ).toBe(bounds.maxZ);
  });

  it('centres an axis whose view is wider than the bounds instead of flapping', () => {
    // A 50-wide view cannot fit a 28-wide area at any focus: the limits invert.
    // The clamp must pick one stable centre rather than alternating between the
    // two impossible edges as the worker jitters.
    const view = { halfWidth: 25, farZ: -5, nearZ: 5 };
    const bounds = { minX: -14, maxX: 14, minZ: -20, maxZ: 20 };
    const limits = focusLimits(bounds, view);
    expect(limits.x[0]).toBeGreaterThan(limits.x[1]);
    const east = clampFocusToBounds({
      worker: { x: 13, z: 10 },
      focus: { x: 12.5, z: 9.5 },
      bounds,
      view,
    });
    const west = clampFocusToBounds({
      worker: { x: -14, z: 10 },
      focus: { x: -13, z: 9.5 },
      bounds,
      view,
    });
    expect(east.x).toBe((limits.x[0] + limits.x[1]) / 2);
    expect(west.x).toBe(east.x);
    // The axis with room is untouched on both sides.
    expect(east.z).toBe(9.5);
    expect(west.z).toBe(9.5);
  });

  it('never snaps the eased focus to the raw worker position', () => {
    // Regression: returning `worker` here discarded the eased focus and made
    // every worker step land on the camera, which reads as shaking.
    const view = { halfWidth: 5, farZ: -15, nearZ: 5 };
    const eased = { x: 0.5, z: 0.5 };
    const focus = clampFocusToBounds({
      worker: { x: 40, z: 40 },
      focus: eased,
      bounds: FARM,
      view,
    });
    // x had room, so the eased value survives untouched; z clamps to its limit.
    // Clamping the worker itself would have produced `{ x: 9, z: 18 }`.
    expect(focus).toEqual({ x: eased.x, z: 5 });
    expect(focus).not.toEqual({ x: 9, z: 18 });
    expect(focus).not.toEqual({ x: 40, z: 40 });
  });

  it('never moves the focus when it already fits', () => {
    const view = { halfWidth: 8, farZ: -5, nearZ: 5 };
    expect(
      clampFocusToBounds({
        worker: { x: 2, z: 3 },
        focus: { x: 2, z: 3 },
        bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 },
        view,
      }),
    ).toEqual({ x: 2, z: 3 });
  });
});

describe('workerScreenFraction', () => {
  it('reports 0 at the centre and ±1 at the edges with matching signs', () => {
    const focus = { x: 0, z: 0 };
    expect(workerScreenFraction({ x: 0, z: 0 }, focus, VIEW)).toEqual({
      x: 0,
      z: 0,
    });
    expect(workerScreenFraction({ x: 10, z: 6 }, focus, VIEW)).toEqual({
      x: 1,
      z: 1,
    });
    // The view is asymmetric in z because of the camera pitch, and the negative
    // side must report a negative fraction, not a mirrored positive one.
    expect(workerScreenFraction({ x: -10, z: -4 }, focus, VIEW)).toEqual({
      x: -1,
      z: -1,
    });
  });

  it('treats farZ as negative, so the northward extent is |farZ|', () => {
    const focus = { x: 0, z: 0 };
    // Halfway to the north edge (4 units of ground) is -0.5.
    expect(workerScreenFraction({ x: 0, z: -2 }, focus, VIEW).z).toBeCloseTo(
      -0.5,
      10,
    );
    // Twice the north extent is -2: |farZ| divides, not the signed farZ.
    expect(workerScreenFraction({ x: 0, z: -8 }, focus, VIEW).z).toBeCloseTo(
      -2,
      10,
    );
  });
});

describe('keepWorkerVisible', () => {
  it('returns the focus untouched when the worker is on screen', () => {
    const focus = { x: 0, z: 0 };
    expect(keepWorkerVisible({ x: 1, z: 1 }, focus, VIEW)).toBe(focus);
  });

  it('pulls back only as far as needed and never overshoots past the worker', () => {
    const worker = { x: 14, z: 0 };
    // 11 units behind a 10-unit back extent: fraction -1.1, i.e. off screen.
    const focus = { x: 25, z: 0 };
    const guarded = keepWorkerVisible(worker, focus, VIEW);
    const fraction = Math.abs(workerScreenFraction(worker, guarded, VIEW).x);
    expect(fraction).toBeLessThanOrEqual(MAX_WORKER_SCREEN_FRACTION + 1e-6);
    // It must move towards the worker, never past it.
    expect(guarded.x).toBeLessThan(focus.x);
    expect(guarded.x).toBeGreaterThanOrEqual(worker.x);
    // ...and only just: the worker may sit on the edge, so the focus stops at
    // worker.x + halfWidth (24) rather than collapsing onto the worker.
    expect(guarded.x).toBeGreaterThan(worker.x + VIEW.halfWidth - 0.1);
    expect(guarded.x).toBeLessThanOrEqual(worker.x + VIEW.halfWidth + 1e-6);
    // The axis that was already visible is left alone.
    expect(guarded.z).toBe(focus.z);
  });
});

describe('resolveCameraFocus', () => {
  const screens: Array<[number, number]> = [
    [1920, 1080],
    [1280, 800],
    [2560, 1080],
    [1000, 1400],
    [400, 800],
  ];

  it('keeps the worker on screen for every viewport and farm position', () => {
    for (const [width, height] of screens) {
      const view = viewFor(width, height);
      for (let ix = 0; ix <= 4; ix += 1) {
        for (let iz = 0; iz <= 4; iz += 1) {
          const worker = {
            x: FARM.minX + ((FARM.maxX - FARM.minX) * ix) / 4,
            z: FARM.minZ + ((FARM.maxZ - FARM.minZ) * iz) / 4,
          };
          const focus = resolveCameraFocus({
            worker,
            focus: worker,
            bounds: BOUNDS,
            view,
          });
          const fraction = workerScreenFraction(worker, focus, view);
          const worst = Math.max(Math.abs(fraction.x), Math.abs(fraction.z));
          expect({
            screen: `${width}x${height}`,
            worker,
            visible: worst <= MAX_WORKER_SCREEN_FRACTION + 1e-6,
          }).toEqual({ screen: `${width}x${height}`, worker, visible: true });
        }
      }
    }
  });

  it('keeps the clamped view inside the bounds where the view fits', () => {
    // 16:9 at 1920 wide: the bottom row spans 14.8 units, leaving horizontal
    // slack inside the 41-unit bounds, so the clamp engages and the view stops
    // exactly at the east bound instead of following the worker to the fence.
    const view = viewFor(1920, 1080);
    const worker = { x: FARM.maxX, z: 14 };
    const focus = resolveCameraFocus({
      worker,
      focus: worker,
      bounds: BOUNDS,
      view,
    });
    expect(focus.x).toBeLessThan(worker.x);
    expect(focus.x + view.halfWidth).toBeCloseTo(BOUNDS.maxX, 9);
  });

  it('follows the worker all the way to the fence when the view already fits', () => {
    // Portrait: the bottom row only spans 4.2 units, so there is nothing to
    // clamp on x and the camera must not add a fake stop before the fence.
    const view = viewFor(400, 800);
    const worker = { x: FARM.maxX, z: 14 };
    const focus = resolveCameraFocus({
      worker,
      focus: worker,
      bounds: BOUNDS,
      view,
    });
    expect(focus.x).toBe(worker.x);
    expect(focus.x + view.halfWidth).toBeLessThanOrEqual(BOUNDS.maxX);
  });

  it('never trades the worker for the view: the guard wins at the north fence', () => {
    // `top` is a margin INTO the farm, so the clamp puts the focus so far south
    // that a worker standing on the north fence falls off the top of the screen.
    // Visibility is the hard constraint, so the guard must overscan the bound
    // and keep the worker on screen.
    const worker = { x: 0, z: FARM.minZ };
    for (const [width, height] of screens) {
      const view = viewFor(width, height);
      const limit = focusLimits(BOUNDS, view).z[0];
      const focus = resolveCameraFocus({
        worker,
        focus: worker,
        bounds: BOUNDS,
        view,
      });
      // The guard pulls the focus north of the clamped limit (towards the worker).
      expect(focus.z).toBeLessThan(limit);
      const fraction = workerScreenFraction(worker, focus, view);
      expect(Math.abs(fraction.z)).toBeLessThanOrEqual(
        MAX_WORKER_SCREEN_FRACTION + 1e-6,
      );
    }
  });

  it('clamps the depth axis on a landscape viewport', () => {
    // The view is ~22.6 deep against 34 of bounds depth, so z does have slack.
    const view = viewFor(1920, 1080);
    const worker = { x: 0, z: FARM.maxZ };
    const focus = resolveCameraFocus({
      worker,
      focus: worker,
      bounds: BOUNDS,
      view,
    });
    expect(focus.z).toBeLessThan(worker.z);
    expect(focus.z + view.nearZ).toBeCloseTo(BOUNDS.maxZ, 9);
  });

  it('leaves a worker in the middle of the farm untouched', () => {
    const view = viewFor(1920, 1080);
    const worker = { x: 5, z: 14 };
    expect(
      resolveCameraFocus({ worker, focus: worker, bounds: BOUNDS, view }),
    ).toEqual(worker);
  });

  it('keeps the worker visible for a worker standing past the fence', () => {
    // Nothing is allowed to lose the player, not even a worker outside the map.
    const view = viewFor(1920, 1080);
    const worker = { x: 40, z: -40 };
    const focus = resolveCameraFocus({
      worker,
      focus: worker,
      bounds: BOUNDS,
      view,
    });
    const fraction = workerScreenFraction(worker, focus, view);
    expect(
      Math.max(Math.abs(fraction.x), Math.abs(fraction.z)),
    ).toBeLessThanOrEqual(MAX_WORKER_SCREEN_FRACTION + 1e-6);
  });
});
