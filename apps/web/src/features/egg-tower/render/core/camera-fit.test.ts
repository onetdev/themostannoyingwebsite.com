import { createFollowCamera } from './camera';
import {
  boundsToRect,
  CAMERA_VIEW_MARGINS,
  clampFocusToBounds,
  type FocusArea,
  focusLimits,
  resolveCameraFocus,
  resolveViewBounds,
  type ViewMetrics,
} from './camera-fit';

/** Walkable farm: `FARM_TILE_BOUNDS` (the fence line). */
const FARM = { minX: -14, maxX: 14, minZ: -10, maxZ: 23 };
/** Camera bounds derived from the fence, exactly as the scene composes them. */
const BOUNDS = resolveViewBounds(FARM);

/**
 * The viewport's ground coverage as the clamp measures it. The projection is
 * uniform and the yaw is fixed, so this depends only on the viewport.
 */
function viewFor(width: number, height: number): ViewMetrics {
  const follow = createFollowCamera();
  follow.resize(width, height);
  return follow.viewMetrics();
}

/** True when the view centred on `focus` covers `point` on both axes. */
function viewCovers(
  focus: { x: number; z: number },
  view: ViewMetrics,
  point: { x: number; z: number },
) {
  return (
    Math.abs(point.x - focus.x) <= view.halfWidth + 1e-6 &&
    Math.abs(point.z - focus.z) <= view.halfDepth + 1e-6
  );
}

describe('resolveViewBounds', () => {
  it('applies one margin per edge around the farm fence', () => {
    expect(BOUNDS).toEqual({ minX: -36, maxX: 36, minZ: -32, maxZ: 45 });
    expect(BOUNDS.minX).toBe(FARM.minX - CAMERA_VIEW_MARGINS.left);
    expect(BOUNDS.maxX).toBe(FARM.maxX + CAMERA_VIEW_MARGINS.right);
    expect(BOUNDS.minZ).toBe(FARM.minZ + CAMERA_VIEW_MARGINS.top);
    expect(BOUNDS.maxZ).toBe(FARM.maxZ + CAMERA_VIEW_MARGINS.bottom);
  });

  it('keeps every margin at least as large as the view half-extent', () => {
    // The clamp can only slide the focus within `bounds` shrunk by the view's
    // half-extent. A margin below that would stop the focus short of the fence,
    // so the camera could not centre on a worker standing there and the worker
    // (and the head above it) would drift to the screen edge. This is the
    // invariant the head sweep in `camera-stability.test.ts` relies on.
    const widest = viewFor(2560, 1080);
    for (const edge of ['left', 'right', 'bottom'] as const) {
      expect(CAMERA_VIEW_MARGINS[edge]).toBeGreaterThanOrEqual(
        widest.halfWidth,
      );
    }
    // `top` is negative (it reaches past the north fence); compare magnitudes.
    expect(-CAMERA_VIEW_MARGINS.top).toBeGreaterThanOrEqual(widest.halfDepth);
  });

  it('carries the margins over to a resized farm', () => {
    const bigger: FocusArea = { minX: -30, maxX: 30, minZ: -20, maxZ: 40 };
    const grown = resolveViewBounds(bigger);
    expect(grown).toEqual({ minX: -52, maxX: 52, minZ: -42, maxZ: 62 });
    // Stated as margins rather than literals: a farm change must not need a
    // camera change.
    expect(bigger.minX - grown.minX).toBe(CAMERA_VIEW_MARGINS.left);
    expect(grown.maxX - bigger.maxX).toBe(CAMERA_VIEW_MARGINS.right);
    expect(grown.minZ - bigger.minZ).toBe(CAMERA_VIEW_MARGINS.top);
    expect(grown.maxZ - bigger.maxZ).toBe(CAMERA_VIEW_MARGINS.bottom);
  });

  it('treats top as a world-axis margin, not a screen margin', () => {
    // After the 45 degree yaw there is no "up the screen" world edge to pad, so
    // every edge carries the same allowance and the head fix works regardless of
    // which way the rhombus leans.
    expect(CAMERA_VIEW_MARGINS.left).toBe(CAMERA_VIEW_MARGINS.right);
    expect(CAMERA_VIEW_MARGINS.bottom).toBe(CAMERA_VIEW_MARGINS.left);
    expect(-CAMERA_VIEW_MARGINS.top).toBe(CAMERA_VIEW_MARGINS.left);
  });
});

describe('focusLimits', () => {
  it('subtracts the half-extent from both ends of each axis', () => {
    const view = { halfWidth: 7.4, halfDepth: 9 };
    const limits = focusLimits(BOUNDS, view);
    expect(limits.x).toEqual([-28.6, 28.6]);
    expect(limits.z).toEqual([-23, 36]);
    // Symmetric on both axes: no near/far asymmetry is left to reason about.
    expect(limits.x[0]).toBeCloseTo(-limits.x[1], 10);
    expect(limits.z[0] - BOUNDS.minZ).toBeCloseTo(view.halfDepth, 10);
    expect(BOUNDS.maxZ - limits.z[1]).toBeCloseTo(view.halfDepth, 10);
  });
});

describe('clampFocusToBounds', () => {
  it('clamps an axis with slack so the view stays inside the bounds', () => {
    const view = { halfWidth: 8, halfDepth: 5 };
    const bounds = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };
    const focus = clampFocusToBounds({
      worker: { x: 14, z: 19 },
      focus: { x: 14, z: 19 },
      bounds,
      view,
    });
    expect(focus.x).toBe(12);
    expect(focus.z).toBe(15);
    expect(focus.x + view.halfWidth).toBe(bounds.maxX);
    expect(focus.z + view.halfDepth).toBe(bounds.maxZ);
  });

  it('centres an axis whose view is wider than the bounds instead of flapping', () => {
    // A 50-wide view cannot fit a 28-wide area at any focus: the limits invert.
    // The clamp must pick one stable centre rather than alternating between the
    // two impossible edges as the worker jitters.
    const view = { halfWidth: 25, halfDepth: 5 };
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
    // every worker step land on the camera, which reads as shaking. The eased z
    // starts outside the z band so the clamp engages; x stays inside it.
    const view = { halfWidth: 5, halfDepth: 5 };
    const bounds = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
    const eased = { x: 0.5, z: 9 };
    const focus = clampFocusToBounds({
      worker: { x: 40, z: 40 },
      focus: eased,
      bounds,
      view,
    });
    // x had room, so the eased value survives untouched; z clamps to its limit
    // (bounds.maxZ - halfDepth = 5) instead of jumping to the worker's 40.
    expect(focus).toEqual({ x: eased.x, z: 5 });
    expect(focus).not.toEqual({ x: 40, z: 40 });
    // The clamp narrows the eased value; it does not replace it with the worker.
    expect(focus.z).toBeLessThan(eased.z);
  });

  it('never moves the focus when it already fits', () => {
    const view = { halfWidth: 8, halfDepth: 5 };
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

describe('resolveCameraFocus', () => {
  const screens: Array<[number, number]> = [
    [1920, 1080],
    [1280, 800],
    [2560, 1080],
    [1000, 1400],
    [400, 800],
  ];

  /** The worst case for framing: the focus still sits on the worker. */
  function resolveAtWorker(
    width: number,
    height: number,
    worker: { x: number; z: number },
  ) {
    const view = viewFor(width, height);
    return {
      view,
      focus: resolveCameraFocus({
        worker,
        focus: worker,
        bounds: BOUNDS,
        view,
      }),
    };
  }

  it('is exactly the bounds clamp — no visibility blending is left', () => {
    const view = viewFor(1920, 1080);
    const worker = { x: 30, z: -30 };
    const options = { worker, focus: { x: 3, z: 4 }, bounds: BOUNDS, view };
    expect(resolveCameraFocus(options)).toEqual(clampFocusToBounds(options));
  });

  it('lets the focus reach every walkable point on every viewport', () => {
    // With a margin smaller than the view half-extent the focus would be barred
    // from the fence and the camera could not follow the worker there. This pins
    // that the whole farm stays reachable.
    for (const [width, height] of screens) {
      const view = viewFor(width, height);
      const limits = focusLimits(BOUNDS, view);
      expect({
        screen: `${width}x${height}`,
        coversX: limits.x[0] <= FARM.minX && limits.x[1] >= FARM.maxX,
        coversZ: limits.z[0] <= FARM.minZ && limits.z[1] >= FARM.maxZ,
      }).toEqual({
        screen: `${width}x${height}`,
        coversX: true,
        coversZ: true,
      });
    }
  });

  it('keeps a worker inside the farm on screen for every viewport and position', () => {
    for (const [width, height] of screens) {
      for (let ix = 0; ix <= 4; ix += 1) {
        for (let iz = 0; iz <= 4; iz += 1) {
          const worker = {
            x: FARM.minX + ((FARM.maxX - FARM.minX) * ix) / 4,
            z: FARM.minZ + ((FARM.maxZ - FARM.minZ) * iz) / 4,
          };
          const { view, focus } = resolveAtWorker(width, height, worker);
          expect({
            screen: `${width}x${height}`,
            worker,
            visible: viewCovers(focus, view, worker),
          }).toEqual({ screen: `${width}x${height}`, worker, visible: true });
        }
      }
    }
  });

  it('follows the worker all the way to the corner when the view fits', () => {
    // The point of the large margins: at these extents the view fits inside the
    // bounds everywhere, so the clamp must not add a fake stop before the fence.
    for (const [width, height] of screens) {
      const worker = { x: FARM.maxX, z: FARM.maxZ };
      const { focus } = resolveAtWorker(width, height, worker);
      expect({ screen: `${width}x${height}`, focus }).toEqual({
        screen: `${width}x${height}`,
        focus: worker,
      });
    }
  });

  it('still clamps a worker outside the map', () => {
    // The clamp must not become inert: a worker past the fence is pulled back to
    // the limit instead of dragging the view into the void.
    const worker = { x: 200, z: -200 };
    const { view, focus } = resolveAtWorker(1920, 1080, worker);
    const limits = focusLimits(BOUNDS, view);
    expect(focus.x).toBe(limits.x[1]);
    expect(focus.z).toBe(limits.z[0]);
  });
});

describe('boundsToRect', () => {
  it('passes the bounds straight through for the debug overlay', () => {
    expect(boundsToRect(BOUNDS)).toEqual({
      minX: BOUNDS.minX,
      maxX: BOUNDS.maxX,
      minZ: BOUNDS.minZ,
      maxZ: BOUNDS.maxZ,
    });
  });
});
