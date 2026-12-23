import { createFollowCamera, type GroundRect } from './camera';
import {
  clampFocusToArea,
  keepWorkerVisible,
  MAX_WORKER_SCREEN_FRACTION,
  resolveCameraFocus,
  toViewOffsets,
  workerScreenFraction,
} from './camera-fit';

/** Walkable farm: `FARM_TILE_BOUNDS` (the fence line). */
const FARM = { minX: -14, maxX: 14, minZ: -10, maxZ: 23 };
const WORKER = { x: 1.5, z: 17.5 };

/**
 * Visible ground rectangle of the real follow camera, as offsets from the
 * focus. Because the camera only translates rigidly, these offsets are the same
 * for every worker position on a given viewport.
 */
function offsetsFor(width: number, height: number): GroundRect {
  const follow = createFollowCamera();
  follow.resize(width, height);
  follow.snapTo(WORKER);
  return toViewOffsets(follow.groundRect(), follow.focus());
}

describe('clampFocusToArea', () => {
  it('clamps an axis with slack so the view stays inside the area', () => {
    const offsets = { minX: -8, maxX: 8, minZ: -5, maxZ: 5 };
    const area = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };
    const focus = clampFocusToArea({
      worker: { x: 14, z: 19 },
      focus: { x: 14, z: 19 },
      offsets,
      area,
    });
    // Slack is 12 on x and 15 on z, so the focus cannot go further.
    expect(focus.x).toBe(12);
    expect(focus.z).toBe(15);
  });

  it('leaves an axis free when the view is wider than the area', () => {
    const offsets = { minX: -25, maxX: 25, minZ: -5, maxZ: 5 };
    const area = { minX: -14, maxX: 14, minZ: -20, maxZ: 20 };
    const focus = clampFocusToArea({
      worker: { x: 13, z: 10 },
      focus: { x: 12.5, z: 9.5 },
      offsets,
      area,
    });
    // No horizontal slack: the eased focus passes through untouched so the
    // camera keeps following smoothly instead of snapping to the raw worker.
    expect(focus.x).toBe(12.5);
    expect(focus.z).toBe(9.5);
  });

  it('never snaps a free axis to the raw worker position', () => {
    // Regression: returning `worker` here discarded the eased focus and made
    // every worker step land on the camera, which reads as shaking.
    const offsets = { minX: -30, maxX: 30, minZ: -30, maxZ: 30 };
    const area = { minX: -14, maxX: 14, minZ: -10, maxZ: 23 };
    const eased = { x: 0.5, z: 0.5 };
    const focus = clampFocusToArea({
      worker: { x: 40, z: 40 },
      focus: eased,
      offsets,
      area,
    });
    expect(focus).toEqual(eased);
  });

  it('never moves the focus when the worker is already inside', () => {
    const offsets = { minX: -8, maxX: 8, minZ: -5, maxZ: 5 };
    const area = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };
    expect(
      clampFocusToArea({
        worker: { x: 2, z: 3 },
        focus: { x: 2, z: 3 },
        offsets,
        area,
      }),
    ).toEqual({ x: 2, z: 3 });
  });
});

describe('workerScreenFraction', () => {
  it('reports 0 at the focus and 1 at the edge', () => {
    const offsets = { minX: -10, maxX: 10, minZ: -4, maxZ: 6 };
    const focus = { x: 0, z: 0 };
    expect(workerScreenFraction({ x: 0, z: 0 }, focus, offsets)).toEqual({
      x: 0,
      z: 0,
    });
    // The view is asymmetric in z because of the camera pitch.
    expect(workerScreenFraction({ x: 10, z: 6 }, focus, offsets)).toEqual({
      x: 1,
      z: 1,
    });
    expect(workerScreenFraction({ x: -10, z: -4 }, focus, offsets)).toEqual({
      x: -1,
      z: -1,
    });
  });
});

describe('keepWorkerVisible', () => {
  it('returns the focus untouched when the worker is on screen', () => {
    const offsets = { minX: -10, maxX: 10, minZ: -4, maxZ: 6 };
    const focus = { x: 0, z: 0 };
    expect(keepWorkerVisible({ x: 1, z: 1 }, focus, offsets)).toBe(focus);
  });

  it('pulls the focus back when the worker would leave the screen', () => {
    const offsets = { minX: -10, maxX: 10, minZ: -4, maxZ: 6 };
    const worker = { x: 14, z: 0 };
    // 11 units behind a 10-unit back extent: fraction -1.1, i.e. off screen.
    const focus = { x: 25, z: 0 };
    const guarded = keepWorkerVisible(worker, focus, offsets);
    const fraction = Math.abs(workerScreenFraction(worker, guarded, offsets).x);
    expect(fraction).toBeLessThanOrEqual(MAX_WORKER_SCREEN_FRACTION + 1e-6);
    // It must move towards the worker, never past it.
    expect(guarded.x).toBeLessThan(focus.x);
    expect(guarded.x).toBeGreaterThanOrEqual(worker.x);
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
      const offsets = offsetsFor(width, height);
      for (let ix = 0; ix <= 4; ix += 1) {
        for (let iz = 0; iz <= 4; iz += 1) {
          const worker = {
            x: FARM.minX + ((FARM.maxX - FARM.minX) * ix) / 4,
            z: FARM.minZ + ((FARM.maxZ - FARM.minZ) * iz) / 4,
          };
          const focus = resolveCameraFocus({
            worker,
            focus: worker,
            offsets,
            area: FARM,
          });
          const fraction = workerScreenFraction(worker, focus, offsets);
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

  it('keeps the view inside the farm on the axis that has slack', () => {
    // Portrait: the view is narrow, so horizontal slack exists and is used.
    const offsets = offsetsFor(400, 800);
    const worker = { x: FARM.maxX, z: 8 };
    const focus = resolveCameraFocus({
      worker,
      focus: worker,
      offsets,
      area: FARM,
    });
    // The camera stops before the fence instead of letting the view run off the
    // east edge. The guard may allow a whisker of overscan to keep the worker
    // on screen (see the next test), so allow a small tolerance here.
    expect(focus.x).toBeLessThan(worker.x);
    expect(focus.x + offsets.maxX).toBeLessThanOrEqual(FARM.maxX + 1);
  });

  it('never trades the worker for the view: the guard wins at the fence', () => {
    // At the far east fence the worker is inside but the view overshoots; the
    // worker's visibility is the hard constraint, so some overscan is expected
    // and bounded by the clamp.
    const offsets = offsetsFor(400, 800);
    const worker = { x: FARM.maxX, z: 8 };
    const focus = resolveCameraFocus({
      worker,
      focus: worker,
      offsets,
      area: FARM,
    });
    const fraction = workerScreenFraction(worker, focus, offsets);
    expect(Math.abs(fraction.x)).toBeLessThanOrEqual(
      MAX_WORKER_SCREEN_FRACTION + 1e-6,
    );
  });

  it('leaves the camera following the worker on a landscape viewport', () => {
    // 16:9 sees ~38 units of width: wider than the 28-unit farm, so there is no
    // horizontal slack and the camera must keep the worker centred.
    const offsets = offsetsFor(1920, 1080);
    const worker = { x: FARM.maxX - 1, z: 8 };
    const focus = resolveCameraFocus({
      worker,
      focus: worker,
      offsets,
      area: FARM,
    });
    expect(focus.x).toBeCloseTo(worker.x, 5);
  });

  it('clamps the depth axis on a landscape viewport', () => {
    // The view is ~23 deep against 33 of farm depth, so z does have slack.
    const offsets = offsetsFor(1920, 1080);
    const worker = { x: 0, z: FARM.maxZ };
    const focus = resolveCameraFocus({
      worker,
      focus: worker,
      offsets,
      area: FARM,
    });
    expect(focus.z).toBeLessThan(worker.z);
    expect(focus.z + offsets.maxZ).toBeLessThanOrEqual(FARM.maxZ + 1);
  });
});
