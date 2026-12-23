import { createFollowCamera } from './camera';
import { resolveCameraFocus, toViewOffsets } from './camera-fit';

const FARM = { minX: -14, maxX: 14, minZ: -10, maxZ: 23 };

function installClamp(
  follow: ReturnType<typeof createFollowCamera>,
  measureAgainstEasedFocus = false,
) {
  follow.setFocusResolver((focus, worker, viewFocus) =>
    resolveCameraFocus({
      worker,
      focus,
      offsets: toViewOffsets(
        follow.groundRect(),
        // The shipped bug measured against the eased focus; that mixes the
        // unapplied focus with the camera matrix and oscillates every frame.
        measureAgainstEasedFocus ? focus : viewFocus,
      ),
      area: FARM,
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
    let maxStep = 0;
    for (let index = 1; index < points.length; index += 1) {
      const previous = points[index - 1];
      const current = points[index];
      if (!previous || !current) continue;
      maxStep = Math.max(maxStep, Math.abs(current.z - previous.z));
    }
    expect(countReversals(points, 'z')).toBe(0);
    // A single frame at 60fps walking 0.1/frame cannot teleport the camera.
    expect(maxStep).toBeLessThan(1);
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
  it('regression: measuring offsets against the eased focus oscillates', () => {
    // This is what shipped and produced visible shaking: the view rectangle
    // reflects the previous focus but was subtracted from the newly eased one.
    const follow = createFollowCamera();
    follow.resize(1600, 1000);
    installClamp(follow, true);
    follow.snapTo({ x: 0, z: 5 });
    const points: Array<{ x: number; z: number }> = [];
    for (let frame = 0; frame < 180; frame += 1) {
      follow.follow({ x: 0, z: 5 + frame * 0.1 }, 1 / 60);
      points.push(follow.focus());
    }
    expect(countReversals(points, 'z')).toBeGreaterThan(0);
  });
});
