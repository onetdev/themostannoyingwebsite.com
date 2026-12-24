import * as THREE from 'three';
import type { SurfaceMap, Vec2 } from '../../game';
import { BASE_CAMERA_YAW, getCameraYaw, setCameraYaw } from './camera-state';

/**
 * Orthographic follow camera for the v2 isometric view.
 *
 * - Always centred on the tracked actor (no bounds clamp); eases toward the
 *   target with frame-rate independent exponential decay.
 * - Four discrete yaw orientations (the base diagonal + 90° steps), switched
 *   with an eased ~0.3 s snap.
 * - Zoom is the horizontal world width of the orthographic frustum, expressed
 *   as "cells visible across" and clamped between `MIN_VISIBLE_CELLS` and the
 *   full island footprint + 20% margin.
 */

/** Isometric elevation: the classic 2:1 diamond look (`atan(1/√2)` ≈ 35.264°). */
export const ISO_PITCH = Math.atan(1 / Math.SQRT2);

const NEAR = 0.1;
const FAR = 320;
/** Height above the focus the rig keeps constant while orbiting. */
const ORBIT_HEIGHT = 26;
const FOCUS_HEIGHT = 0.6;
/** Frame-rate independent follow decay rate (1/s). */
const FOLLOW_SPEED = 6;
/** Default horizontal cells framed across the viewport at start. */
export const DEFAULT_VISIBLE_CELLS = 14;
/** Fully zoomed in: about 6 cells across. */
export const MIN_VISIBLE_CELLS = 6;
/** Yaw snap duration in seconds. */
export const YAW_SNAP_SECONDS = 0.3;

export interface CellsClamp {
  min: number;
  max: number;
}

export interface FollowCamera {
  camera: THREE.OrthographicCamera;
  resize(width: number, height: number): void;
  /** Instantly centres on a target (spawn/teleport). */
  snapTo(target: Vec2): void;
  /** Eases toward the tracked target using exponential decay. */
  follow(target: Vec2, deltaSeconds: number): void;
  /** Current focus point on the ground plane. */
  focus(): Vec2;
  /** Steps the yaw orientation by `direction` 90° quarters with an eased snap. */
  rotateBy(direction: 1 | -1): void;
  /** Advances the yaw snap animation; called once per frame. */
  update(deltaSeconds: number): void;
  /** Current (possibly mid-animation) camera yaw. */
  yaw(): number;
  /** Current yaw quarter index 0..3 (0 = base diagonal). */
  yawIndex(): number;
  /** Sets the visible horizontal cell span, clamped. */
  setVisibleCells(cells: number): void;
  /** Multiplies the visible cell span by a factor, clamped (wheel zoom). */
  zoomBy(factor: number): void;
  visibleCells(): number;
  /** Target cell span bounds derived from the map footprint and aspect. */
  cellsClamp(): CellsClamp;
  /** Ground-plane hit point for an NDC coordinate, or null above horizon. */
  groundPoint(ndcX: number, ndcY: number): Vec2 | null;
  /** Ground rectangle covered by the viewport (for debug/shadow helpers). */
  groundRect(): { minX: number; maxX: number; minZ: number; maxZ: number };
}

function easeOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - (1 - clamped) ** 3;
}

const scratchNear = new THREE.Vector3();
const scratchFar = new THREE.Vector3();
const scratchRay = new THREE.Vector3();

/**
 * Maximum visible horizontal span: the island footprint projected under the
 * 45° yaw (its diamond diagonal) plus a 20% margin.
 */
export function computeMaxVisibleCells(
  map: SurfaceMap,
  aspect: number,
): number {
  const bounds = map.bounds;
  const width = bounds.maxTX - bounds.minTX;
  const depth = bounds.maxTZ - bounds.minTZ;
  // Under a 45° yaw the axis-aligned island projects to a diamond whose
  // horizontal diagonal is (width + depth) / sqrt(2).
  const diagonal = (width + depth) / Math.SQRT2;
  const margin = 1.2;
  // On narrow viewports the vertical span binds, so widen horizontally enough
  // for the same projected diagonal to fit vertically too.
  const aspectFactor = Math.max(1, 1 / Math.max(aspect, 0.5));
  return diagonal * margin * aspectFactor;
}

export function createFollowCamera(
  map: SurfaceMap,
  aspect = 16 / 9,
): FollowCamera {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, NEAR, FAR);
  let viewAspect = aspect;
  let visibleCells = DEFAULT_VISIBLE_CELLS;
  let focus: Vec2 = { x: 0, z: 0 };
  let yaw = BASE_CAMERA_YAW;
  let yawIndex = 0;
  let isSnapping = false;
  let snapFromYaw = BASE_CAMERA_YAW;
  let snapToYaw = BASE_CAMERA_YAW;
  let snapElapsed = 0;
  // Continuous rotation target: quarter steps can accumulate past ±4.
  let targetQuarter = 0;

  function maxCells(): number {
    return Math.max(
      DEFAULT_VISIBLE_CELLS,
      computeMaxVisibleCells(map, viewAspect),
    );
  }

  function clampCells(cells: number): number {
    return Math.min(maxCells(), Math.max(MIN_VISIBLE_CELLS, cells));
  }

  function apply() {
    const halfWidth = visibleCells / 2;
    const halfHeight = halfWidth / viewAspect;
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();

    const rise = ORBIT_HEIGHT - FOCUS_HEIGHT;
    const distance = rise * Math.SQRT2;
    camera.position.set(
      focus.x + distance * Math.sin(yaw),
      ORBIT_HEIGHT,
      focus.z + distance * Math.cos(yaw),
    );
    camera.lookAt(focus.x, FOCUS_HEIGHT, focus.z);
    camera.updateMatrixWorld();
    setCameraYaw(yaw);
  }

  function followTarget(target: Vec2, deltaSeconds: number) {
    const t = 1 - Math.exp(-FOLLOW_SPEED * Math.max(deltaSeconds, 0));
    focus = {
      x: focus.x + (target.x - focus.x) * t,
      z: focus.z + (target.z - focus.z) * t,
    };
    apply();
  }

  function updateYawSnap(deltaSeconds: number) {
    if (!isSnapping) {
      return;
    }
    snapElapsed += Math.max(deltaSeconds, 0);
    const progress = Math.min(1, snapElapsed / YAW_SNAP_SECONDS);
    yaw = snapFromYaw + (snapToYaw - snapFromYaw) * easeOutCubic(progress);
    if (progress >= 1) {
      yaw = snapToYaw;
      isSnapping = false;
    }
    apply();
  }

  function groundPoint(ndcX: number, ndcY: number): Vec2 | null {
    scratchNear.set(ndcX, ndcY, -1).unproject(camera);
    scratchFar.set(ndcX, ndcY, 1).unproject(camera);
    scratchRay.copy(scratchFar).sub(scratchNear);
    if (-scratchRay.y <= 1e-6) {
      return null;
    }
    const distance = scratchNear.y / -scratchRay.y;
    return {
      x: scratchNear.x + scratchRay.x * distance,
      z: scratchNear.z + scratchRay.z * distance,
    };
  }

  apply();

  return {
    camera,
    resize(width: number, height: number) {
      viewAspect = width / Math.max(1, height);
      visibleCells = clampCells(visibleCells);
      apply();
    },
    snapTo(target: Vec2) {
      focus = { x: target.x, z: target.z };
      apply();
    },
    follow(target: Vec2, deltaSeconds: number) {
      followTarget(target, deltaSeconds);
    },
    focus() {
      return { x: focus.x, z: focus.z };
    },
    rotateBy(direction: 1 | -1) {
      targetQuarter += direction;
      // Nearest equivalent target yaw so a snap mid-rotation stays short.
      const baseQuarter = Math.round((yaw - BASE_CAMERA_YAW) / (Math.PI / 2));
      targetQuarter = baseQuarter + direction;
      snapFromYaw = yaw;
      snapToYaw = BASE_CAMERA_YAW + targetQuarter * (Math.PI / 2);
      yawIndex = ((targetQuarter % 4) + 4) % 4;
      snapElapsed = 0;
      isSnapping = true;
    },
    update(deltaSeconds: number) {
      updateYawSnap(deltaSeconds);
    },
    yaw() {
      return yaw;
    },
    yawIndex() {
      return yawIndex;
    },
    setVisibleCells(cells: number) {
      visibleCells = clampCells(cells);
      apply();
    },
    zoomBy(factor: number) {
      visibleCells = clampCells(visibleCells * factor);
      apply();
    },
    visibleCells() {
      return visibleCells;
    },
    cellsClamp() {
      return { min: MIN_VISIBLE_CELLS, max: maxCells() };
    },
    groundPoint,
    groundRect() {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const point = groundPoint(sx, sz);
        if (!point) {
          continue;
        }
        minX = Math.min(minX, point.x);
        maxX = Math.max(maxX, point.x);
        minZ = Math.min(minZ, point.z);
        maxZ = Math.max(maxZ, point.z);
      }
      if (!Number.isFinite(minX)) {
        return { minX: focus.x, maxX: focus.x, minZ: focus.z, maxZ: focus.z };
      }
      return { minX, maxX, minZ, maxZ };
    },
  };
}

export { getCameraYaw };
