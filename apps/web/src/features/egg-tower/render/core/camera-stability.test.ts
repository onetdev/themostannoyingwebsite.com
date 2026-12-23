import * as THREE from 'three';
import {
  BILLBOARD_PITCH,
  BILLBOARD_YAW,
  createFollowCamera,
  type FollowCamera,
  ISO_YAW,
} from './camera';
import { resolveCameraFocus, resolveViewBounds } from './camera-fit';

/** Walkable farm: `FARM_TILE_BOUNDS` (the fence line). */
const FARM = { minX: -14, maxX: 14, minZ: -10, maxZ: 23 };
/** Camera bounds derived from the fence, exactly as the scene composes them. */
const BOUNDS = resolveViewBounds(FARM);
/** Isometric elevation: the rig's offset ratio, `atan(1 / sqrt(2))`. */
const ISO_PITCH = Math.atan(1 / Math.SQRT2);
/** Height above the ground the rig aims at, mirrored from `camera.ts`. */
const FOCUS_HEIGHT = 0.6;
/**
 * Height the player character reads at on screen. The authored `worker.glb`
 * measures 1.86 units to the top of the straw hat, so this matches the real
 * model rather than approximating it.
 */
const WORKER_HEIGHT = 1.86;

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
    // Both deltas must be real movement. Once the clamp saturates the trace sits
    // on a limit and reports +/-1e-15 float noise, which is not shake.
    if (d0 * d1 < 0 && Math.abs(d0) > 1e-9 && Math.abs(d1) > 1e-9) {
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

/** NDC of a world point under the shipped rig. */
function ndcOf(
  follow: FollowCamera,
  x: number,
  y: number,
  z: number,
): { x: number; y: number } {
  const p = new THREE.Vector3(x, y, z).project(follow.camera);
  return { x: p.x, y: p.y };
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
    // The band is wide enough now that the focus tracks the worker instead of
    // pinning to a limit. The trace therefore trails the worker by the easing
    // steady-state lag `step * (1 - t) / t`, not by a clamp edge.
    const t = 1 - Math.exp(-6 / 60);
    const lag = (0.1 * (1 - t)) / t;
    const worker = 8 + 179 * 0.1;
    expect(points[points.length - 1]?.z).toBeCloseTo(worker - lag, 6);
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

describe('isometric rig geometry', () => {
  it('keeps the pitch at exactly 35.264 degrees with the yaw applied', () => {
    // Yaw rotates the offset around the vertical axis, which cannot change the
    // elevation. This is the assertion that would catch a yaw leaking into the
    // pitch (for example by rotating the whole offset vector in the wrong basis).
    for (const [width, height] of [
      [1920, 1080],
      [900, 1200],
      [2560, 1080],
    ]) {
      const follow = shippedCamera(width, height);
      follow.snapTo({ x: 3, z: 9 });
      const direction = follow.camera.getWorldDirection(new THREE.Vector3());
      const pitch = Math.asin(-direction.y);
      expect({ screen: `${width}x${height}`, pitch }).toEqual({
        screen: `${width}x${height}`,
        pitch,
      });
      expect(pitch).toBeCloseTo(ISO_PITCH, 9);
      expect((pitch * 180) / Math.PI).toBeCloseTo(35.264, 3);
    }
  });

  it('places the camera at ISO_YAW around the focus', () => {
    const follow = shippedCamera(1920, 1080);
    follow.snapTo({ x: 3, z: 9 });
    const focus = follow.focus();
    const { camera } = follow;
    const offsetYaw = Math.atan2(
      camera.position.x - focus.x,
      camera.position.z - focus.z,
    );
    expect(offsetYaw).toBeCloseTo(ISO_YAW, 9);
    expect(ISO_YAW).toBeCloseTo(-Math.PI / 4, 12);
    // South-west: negative X and positive Z from the focus.
    expect(camera.position.x).toBeLessThan(focus.x);
    expect(camera.position.z).toBeGreaterThan(focus.z);
    // The horizontal distance is still `rise * sqrt(2)`, which is what encodes
    // the pitch; the yaw only rotates it.
    const horizontal = Math.hypot(
      camera.position.x - focus.x,
      camera.position.z - focus.z,
    );
    expect(horizontal).toBeCloseTo(
      (camera.position.y - FOCUS_HEIGHT) * Math.SQRT2,
      6,
    );
  });

  it('keeps billboards aligned with the rig', () => {
    expect(BILLBOARD_PITCH).toBeCloseTo(-ISO_PITCH, 12);
    // A billboard only faces the camera when its Y rotation matches the yaw.
    expect(BILLBOARD_YAW).toBe(ISO_YAW);
  });

  it('frames the island at about 34.7 world units across on 16:9', () => {
    // Pins the consequence of VIEW_SIZE = 14 so a future zoom tweak cannot
    // silently undo the diorama framing. Measured before the responsive scale,
    // the ground rhombus AABB is ~34.7 across at 16:9.
    const follow = shippedCamera(1920, 1080);
    const rect = follow.groundRect();
    const across = Math.max(rect.maxX - rect.minX, rect.maxZ - rect.minZ);
    // The responsive scale at 1920x1080 is 0.9, so ~31.3 actual world units.
    expect(across).toBeCloseTo(31.3, 1);
    expect(across / 0.9).toBeCloseTo(34.7, 1);
    // Sanity: the farm is 28 x 33, so the view covers the island plus a margin
    // rather than shrinking to a single field.
    expect(across).toBeGreaterThan(FARM.maxX - FARM.minX);
  });
});

describe('worker head visibility', () => {
  const screens: Array<[number, number]> = [
    [1920, 1080],
    [900, 1200],
    [2560, 1080],
  ];

  /** Fence corners, fence midpoints, the farm centre and the spawn point. */
  const probes: Array<{ x: number; z: number }> = [
    { x: FARM.minX, z: FARM.minZ },
    { x: 0, z: FARM.minZ },
    { x: FARM.maxX, z: FARM.minZ },
    { x: FARM.minX, z: FARM.maxZ },
    { x: 0, z: FARM.maxZ },
    { x: FARM.maxX, z: FARM.maxZ },
    { x: FARM.minX, z: 6.5 },
    { x: FARM.maxX, z: 6.5 },
    { x: 0, z: 6.5 },
    { x: 1, z: 17 },
  ];

  it('keeps the head inside the viewport at every fence point', () => {
    // The clamp only pins the worker's feet. Under the iso tilt the head sits
    // above them and projects further towards the screen edge, so this projects
    // the real head point rather than trusting the ground rectangle — the ground
    // rectangle is exactly what cannot see this.
    const failures: string[] = [];
    for (const [width, height] of screens) {
      const follow = shippedCamera(width, height);
      for (const worker of probes) {
        follow.snapTo(worker);
        const head = ndcOf(follow, worker.x, WORKER_HEIGHT, worker.z);
        const feet = ndcOf(follow, worker.x, 0, worker.z);
        if (Math.abs(head.x) > 1 || Math.abs(head.y) > 1) {
          failures.push(
            `${width}x${height} worker=(${worker.x},${worker.z}) head=(${head.x.toFixed(3)},${head.y.toFixed(3)})`,
          );
        }
        if (Math.abs(feet.x) > 1 || Math.abs(feet.y) > 1) {
          failures.push(
            `${width}x${height} worker=(${worker.x},${worker.z}) feet=(${feet.x.toFixed(3)},${feet.y.toFixed(3)})`,
          );
        }
      }
    }
    expect(failures).toEqual([]);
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
    expect(south.halfDepth).toBeCloseTo(north.halfDepth, 10);
    // Resizing is the only thing allowed to change the extents.
    follow.resize(400, 800);
    expect(follow.viewMetrics().halfWidth).toBeLessThan(north.halfWidth);
  });

  it('reports symmetric half-extents on both axes', () => {
    // The yaw makes the ground a rhombus; a symmetric half-extent per axis is
    // what the per-axis clamp consumes, so near/far asymmetry is gone.
    for (const [width, height] of [
      [1920, 1080],
      [900, 1200],
      [2560, 1080],
    ]) {
      const follow = shippedCamera(width, height);
      follow.snapTo({ x: 0, z: 6.5 });
      const view = follow.viewMetrics();
      const rect = follow.groundRect();
      const focus = follow.focus();
      expect({ screen: `${width}x${height}`, view }).toEqual({
        screen: `${width}x${height}`,
        view,
      });
      expect(view.halfWidth).toBeCloseTo(
        Math.max(focus.x - rect.minX, rect.maxX - focus.x),
        9,
      );
      expect(view.halfDepth).toBeCloseTo(
        Math.max(focus.z - rect.minZ, rect.maxZ - focus.z),
        9,
      );
      // At 45 degrees the diamond's AABB is square, so both axes agree.
      expect(view.halfWidth).toBeCloseTo(view.halfDepth, 9);
    }
  });

  it('keeps the whole farm inside the clamped view', () => {
    const follow = shippedCamera(1920, 1080);
    for (const worker of [
      { x: FARM.minX, z: FARM.minZ },
      { x: FARM.maxX, z: FARM.minZ },
      { x: FARM.minX, z: FARM.maxZ },
      { x: FARM.maxX, z: FARM.maxZ },
      { x: 0, z: 14 },
    ]) {
      follow.snapTo(worker);
      const focus = follow.focus();
      const view = follow.viewMetrics();
      expect({
        worker,
        onScreen:
          Math.abs(worker.x - focus.x) <= view.halfWidth + 1e-6 &&
          Math.abs(worker.z - focus.z) <= view.halfDepth + 1e-6,
      }).toEqual({ worker, onScreen: true });
    }
  });
});
