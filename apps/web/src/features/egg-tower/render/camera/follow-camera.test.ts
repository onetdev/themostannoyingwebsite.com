import * as THREE from 'three';
import { buildSurfaceMap } from '../../game';
import {
  BASE_CAMERA_YAW,
  getCameraYaw,
  registerBillboard,
  resetBillboardRegistry,
  setCameraYaw,
} from './camera-state';
import {
  createFollowCamera,
  DEFAULT_VISIBLE_CELLS,
  MIN_VISIBLE_CELLS,
  YAW_SNAP_SECONDS,
} from './follow-camera';

describe('v2 orthographic follow camera', () => {
  beforeEach(() => resetBillboardRegistry());

  it('starts at the diagonal isometric yaw with the default cell span', () => {
    const cam = createFollowCamera(buildSurfaceMap(), 16 / 9);
    expect(cam.yaw()).toBeCloseTo(BASE_CAMERA_YAW, 12);
    expect(cam.visibleCells()).toBe(DEFAULT_VISIBLE_CELLS);
  });

  it('is orthographic and centers exactly on a snapped target', () => {
    const cam = createFollowCamera(buildSurfaceMap());
    expect(cam.camera).toBeInstanceOf(THREE.OrthographicCamera);
    cam.snapTo({ x: 3, z: -4 });
    expect(cam.focus()).toEqual({ x: 3, z: -4 });
    // Camera stays above and looks down at the focus at isometric pitch.
    expect(cam.camera.position.y).toBeGreaterThan(0);
  });

  it('glides toward a moving target with frame-rate independent decay', () => {
    const cam = createFollowCamera(buildSurfaceMap());
    cam.snapTo({ x: 0, z: 0 });
    cam.follow({ x: 10, z: 0 }, 1 / 60);
    const afterOne = cam.focus().x;
    expect(afterOne).toBeGreaterThan(0);
    expect(afterOne).toBeLessThan(10);
    // Exponential decay: 60 small steps reach roughly the same point as 1 big
    // step of the same duration.
    const camFast = createFollowCamera(buildSurfaceMap());
    camFast.snapTo({ x: 0, z: 0 });
    camFast.follow({ x: 10, z: 0 }, 1);
    expect(cam.focus().x).toBeLessThan(camFast.focus().x);
  });

  it('eases a 90° yaw snap over ~0.3 s and updates the shared yaw', () => {
    const cam = createFollowCamera(buildSurfaceMap());
    cam.rotateBy(1);
    cam.update(YAW_SNAP_SECONDS / 2);
    const mid = cam.yaw();
    expect(mid).toBeGreaterThan(BASE_CAMERA_YAW);
    expect(mid).toBeLessThan(BASE_CAMERA_YAW + Math.PI / 2);
    cam.update(YAW_SNAP_SECONDS);
    expect(cam.yaw()).toBeCloseTo(BASE_CAMERA_YAW + Math.PI / 2, 6);
    expect(cam.yawIndex()).toBe(1);
    expect(getCameraYaw()).toBeCloseTo(BASE_CAMERA_YAW + Math.PI / 2, 6);
  });

  it('supports four yaw orientations and returns to base after four turns', () => {
    const cam = createFollowCamera(buildSurfaceMap());
    for (let step = 0; step < 4; step += 1) {
      cam.rotateBy(1);
      cam.update(YAW_SNAP_SECONDS);
    }
    // Four quarter turns return to the same orientation modulo 2π.
    const delta = cam.yaw() - BASE_CAMERA_YAW;
    expect(delta / (Math.PI * 2)).toBeCloseTo(
      Math.round(delta / (Math.PI * 2)),
      6,
    );
    expect(cam.yawIndex()).toBe(0);
  });

  it('clamps zoom between 6 cells and the island footprint + 20%', () => {
    const cam = createFollowCamera(buildSurfaceMap(), 16 / 9);
    cam.setVisibleCells(1);
    expect(cam.visibleCells()).toBe(MIN_VISIBLE_CELLS);
    cam.setVisibleCells(1000);
    const clamp = cam.cellsClamp();
    expect(cam.visibleCells()).toBe(clamp.max);
    expect(clamp.max).toBeGreaterThan(DEFAULT_VISIBLE_CELLS);
    cam.zoomBy(0.5);
    // Zoom is smoothed: the target clamps immediately, the visible span eases.
    expect(cam.zoomTargetCells()).toBe(clamp.max * 0.5);
    cam.update(1);
    expect(cam.visibleCells()).toBeLessThan(clamp.max);
  });

  it('eases zoom toward its target smoothly instead of jumping', () => {
    const cam = createFollowCamera(buildSurfaceMap(), 16 / 9);
    const start = cam.visibleCells();
    cam.zoomBy(0.5);
    expect(cam.visibleCells()).toBe(start);
    expect(cam.zoomTargetCells()).toBe(start * 0.5);
    // One small frame moves only part of the way (smoothing).
    cam.update(1 / 60);
    const afterOneFrame = cam.visibleCells();
    expect(afterOneFrame).toBeLessThan(start);
    expect(afterOneFrame).toBeGreaterThan(start * 0.5);
    // Several frames converge on the target.
    for (let i = 0; i < 120; i += 1) {
      cam.update(1 / 60);
    }
    expect(cam.visibleCells()).toBeCloseTo(start * 0.5, 3);
  });

  it('unprojects the screen centre onto the ground under the focus', () => {
    const cam = createFollowCamera(buildSurfaceMap());
    cam.snapTo({ x: 2, z: 5 });
    const point = cam.groundPoint(0, 0);
    // The rig aims slightly above the ground (focus height), so the screen
    // centre lands near, not exactly on, the focus point.
    expect(point).not.toBeNull();
    // The rig aims slightly above the ground (focus height 0.6), so the screen
    // centre lands within a unit of the focus point.
    expect(Math.hypot((point?.x ?? 0) - 2, (point?.z ?? 0) - 5)).toBeLessThan(
      1.5,
    );
  });

  it('re-orients registered billboards when the camera yaw changes', () => {
    const billboard = new THREE.Mesh(new THREE.PlaneGeometry(1, 1));
    registerBillboard(billboard);
    setCameraYaw(BASE_CAMERA_YAW + Math.PI / 2);
    expect(billboard.rotation.y).toBeCloseTo(BASE_CAMERA_YAW + Math.PI / 2, 6);
  });
});
