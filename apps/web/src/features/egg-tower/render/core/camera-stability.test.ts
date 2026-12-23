import { createFollowCamera, type FollowCamera } from './camera';
import {
  focusLimits,
  resolveCameraFocus,
  resolveViewBounds,
  workerScreenFraction,
} from './camera-fit';

/** Walkable farm: `FARM_TILE_BOUNDS` (the fence line). */
const FARM = { minX: -14, maxX: 14, minZ: -10, maxZ: 23 };
/** Camera bounds derived from the fence, exactly as the scene composes them. */
const BOUNDS = resolveViewBounds(FARM);

/**
 * Installs the farm-edge clamp. The resolver reads `viewMetrics()` itself, so
 * there is no measured rectangle to mispair with a frame.
 */
function installClamp(follow: FollowCamera) {
  follow.setFocusResolver((focus, worker) =>
    resolveCameraFocus({
      worker,
      focus,
      bounds: BOUNDS,
      view: follow.viewMetrics(),
    }),
  );
  return follow;
}

/** Exactly the wiring in `render/scene.ts`. */
function shippedCamera(width = 1600, height = 1000) {
  const follow = createFollowCamera();
  follow.resize(width, height);
  return installClamp(follow);
}

/** Counts direction reversals along one axis — pure shake signature. */
function countReversals(
  points: Array<{ x: number; z: number }>,
  axis: 'x' | 'z',
) {
  let reversals = 0;
  for (let index = 2; index < points.length; index += 1) {
    const a = points[index - 2];
    const b = points[index - 1];
    const c = points[index];
    if (!a || !b || !c) continue;
    const d0 = b[axis] - a[axis];
    const d1 = c[axis] - b[axis];
    if (d0 * d1 < 0 && Math.abs(d0) > 1e-9) {
      reversals += 1;
    }
  }
  return reversals;
}

/** Largest per-frame movement along `axis`, to catch teleports. */
function maxStep(points: Array<{ x: number; z: number }>, axis: 'x' | 'z') {
  let step = 0;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    if (!previous || !current) continue;
    step = Math.max(step, Math.abs(current[axis] - previous[axis]));
  }
  return step;
}

describe('shipped camera stability', () => {
  it('does not shake while walking south', () => {
    const follow = shippedCamera();
    follow.snapTo({ x: 0, z: 8 });
    // Let the camera and the worker converge first; `snapTo` clamps, so their
    // starting positions differ and the first seconds are a legitimate catch-up
    // rather than shake.
    for (let frame = 0; frame < 120; frame += 1) {
      follow.follow({ x: 0, z: 8 }, 1 / 60);
    }
    const points: Array<{ x: number; z: number }> = [];
    for (let frame = 0; frame < 180; frame += 1) {
      follow.follow({ x: 0, z: 8 + frame * 0.1 }, 1 / 60);
      points.push(follow.focus());
    }
    expect(countReversals(points, 'z')).toBe(0);
    // A single frame at 60fps walking 0.1/frame cannot teleport the camera.
    expect(maxStep(points, 'z')).toBeLessThan(1);
    // Walking south only ever moves the camera south, and the clamp stops it at
    // the near bound rather than letting it run to the worker.
    const limit = focusLimits(BOUNDS, follow.viewMetrics()).z[1];
    expect(points[points.length - 1]?.z).toBeCloseTo(limit, 9);
  });

  it('does not shake while walking east into the fence', () => {
    const follow = shippedCamera();
    follow.snapTo({ x: -10, z: 14 });
    for (let frame = 0; frame < 120; frame += 1) {
      follow.follow({ x: -10, z: 14 }, 1 / 60);
    }
    const points: Array<{ x: number; z: number }> = [];
    for (let frame = 0; frame < 180; frame += 1) {
      follow.follow({ x: -10 + frame * 0.1, z: 14 }, 1 / 60);
      points.push(follow.focus());
    }
    expect(countReversals(points, 'x')).toBe(0);
    expect(maxStep(points, 'x')).toBeLessThan(1);
  });

  it('settles completely when the worker stands still', () => {
    const follow = shippedCamera();
    follow.snapTo({ x: 2, z: 18 });
    for (let frame = 0; frame < 120; frame += 1) {
      follow.follow({ x: 2, z: 18 }, 1 / 60);
    }
    const settled = follow.focus();
    for (let frame = 0; frame < 60; frame += 1) {
      follow.follow({ x: 2, z: 18 }, 1 / 60);
      const now = follow.focus();
      expect(now.x).toBeCloseTo(settled.x, 6);
      expect(now.z).toBeCloseTo(settled.z, 6);
    }
  });
});

describe('follow camera frame consistency', () => {
  it('regression: the resolver trace is monotonic and viewMetrics is focus-independent', () => {
    // The old bug mixed frames: the view rectangle measured against the previous
    // focus was subtracted from the newly eased one, so the clamp and the guard
    // fought and the camera reversed every frame. With the resolver reading
    // `viewMetrics()` that cannot happen, because the metrics do not depend on
    // the focus at all. Both halves of that invariant are asserted here.
    const follow = shippedCamera();
    follow.snapTo({ x: 0, z: 8 });
    const points: Array<{ x: number; z: number }> = [];
    for (let frame = 0; frame < 180; frame += 1) {
      follow.follow({ x: 0, z: 8 + frame * 0.1 }, 1 / 60);
      points.push(follow.focus());
    }
    expect(countReversals(points, 'z')).toBe(0);
    // Zero reversals must mean non-decreasing, not merely "wiggles less": the
    // trace may hold still (the clamp saturates) but it never steps backwards.
    for (let index = 1; index < points.length; index += 1) {
      const previous = points[index - 1];
      const current = points[index];
      if (!previous || !current) continue;
      expect(current.z - previous.z).toBeGreaterThanOrEqual(-1e-12);
    }
    // The real invariant behind the fix: two different focuses on the same
    // viewport report identical metrics, so no frame pairing can skew them.
    follow.snapTo({ x: -13, z: -9 });
    const north = follow.viewMetrics();
    follow.snapTo({ x: 13, z: 22 });
    const south = follow.viewMetrics();
    expect(south.halfWidth).toBeCloseTo(north.halfWidth, 10);
    expect(south.farZ).toBeCloseTo(north.farZ, 10);
    expect(south.nearZ).toBeCloseTo(north.nearZ, 10);
    // `farZ` stays negative (northward) no matter where the camera looks.
    expect(north.farZ).toBeLessThan(0);
    expect(south.farZ).toBeLessThan(0);
    // Resizing is the only thing allowed to change the width.
    follow.resize(400, 800);
    expect(follow.viewMetrics().halfWidth).toBeLessThan(north.halfWidth);
  });

  it('keeps the worker inside the viewport through the resolver wiring', () => {
    const follow = shippedCamera();
    follow.snapTo({ x: FARM.maxX, z: FARM.maxZ });
    for (let frame = 0; frame < 120; frame += 1) {
      follow.follow({ x: FARM.maxX, z: FARM.maxZ }, 1 / 60);
    }
    const worker = { x: FARM.maxX, z: FARM.maxZ };
    const fraction = workerScreenFraction(
      worker,
      follow.focus(),
      follow.viewMetrics(),
    );
    expect(Math.abs(fraction.x)).toBeLessThanOrEqual(1 + 1e-6);
    expect(Math.abs(fraction.z)).toBeLessThanOrEqual(1 + 1e-6);
  });
});
