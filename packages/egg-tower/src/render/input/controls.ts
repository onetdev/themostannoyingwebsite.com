import { EGG_TOWER_CONFIG } from '#/config';
import type { FollowCamera } from '#/render/camera/follow-camera';

/**
 * Camera + canvas input bindings for the v2 controls:
 *  - Q / E and right-drag left/right rotate the camera by 90°;
 *  - R / PageUp and F / PageDown and the scroll wheel zoom the frustum.
 *
 * Pointer picking and keyboard movement live elsewhere. Every handler returns
 * early when disabled (an HTML overlay/modal is open), which implements the
 * input-priority rule for the 3D canvas.
 */

export interface CameraControlsOptions {
  canvas: HTMLCanvasElement;
  camera: FollowCamera;
  /** When false, all handlers are ignored (e.g. overlay or modal is open). */
  isEnabled: () => boolean;
}

export interface CameraControls {
  dispose(): void;
}

/**
 * Exponential wheel zoom sensitivity per normalised pixel of `deltaY`.
 * A 100 px mouse notch (one line-based notch) changes the zoom target by
 * exp(100 * 0.0006) ≈ 1.062, i.e. about 6% — gentle enough to read while
 * still converging in a few ticks.
 */
const controlsConfig = EGG_TOWER_CONFIG.render.controls;
const WHEEL_ZOOM_SENSITIVITY = controlsConfig.wheelZoomSensitivity;
/** Clamp per event so page-scroll / momentum spikes cannot jump the zoom. */
const WHEEL_DELTA_CLAMP = controlsConfig.wheelDeltaClamp;
/** Keyboard zoom step per key press (smoothed in the camera). */
const KEY_ZOOM_STEP = controlsConfig.keyZoomStep;
/** Right-drag pixels per 90° rotation step. */
const DRAG_ROTATE_THRESHOLD = controlsConfig.dragRotateThreshold;

/**
 * Converts a raw wheel event delta to a multiplicative zoom factor for the
 * visible cell span. Normalises `deltaMode` (line/page) to pixels, clamps the
 * magnitude, and applies a gentle exponential curve: positive delta zooms out.
 */
export function wheelZoomFactor(deltaY: number, deltaMode = 0): number {
  const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? 400 : 1;
  const raw = Math.max(
    -WHEEL_DELTA_CLAMP,
    Math.min(WHEEL_DELTA_CLAMP, deltaY * unit),
  );
  if (!Number.isFinite(raw) || raw === 0) {
    return 1;
  }
  return Math.exp(raw * WHEEL_ZOOM_SENSITIVITY);
}

const ZOOM_IN_KEYS = new Set(['r', 'pageup']);
const ZOOM_OUT_KEYS = new Set(['f', 'pagedown']);

export function bindCameraControls({
  canvas,
  camera,
  isEnabled,
}: CameraControlsOptions): CameraControls {
  let dragStartX: number | null = null;
  let rotatedDuringDrag = false;

  const onPointerDown = (event: PointerEvent) => {
    if (!isEnabled() || event.button !== 2) {
      return;
    }
    dragStartX = event.clientX;
    rotatedDuringDrag = false;
    canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const onPointerMove = (event: PointerEvent) => {
    if (dragStartX === null || !isEnabled()) {
      return;
    }
    const delta = event.clientX - dragStartX;
    if (Math.abs(delta) >= DRAG_ROTATE_THRESHOLD) {
      camera.rotateBy(delta > 0 ? 1 : -1);
      dragStartX = event.clientX;
      rotatedDuringDrag = true;
    }
  };

  const onPointerUp = (event: PointerEvent) => {
    if (dragStartX === null) {
      return;
    }
    dragStartX = null;
    canvas.releasePointerCapture?.(event.pointerId);
    if (rotatedDuringDrag) {
      event.preventDefault();
    }
  };

  const onContextMenu = (event: MouseEvent) => {
    // Right-click is the camera rotate drag, never the browser menu.
    event.preventDefault();
  };

  const onWheel = (event: WheelEvent) => {
    if (!isEnabled()) {
      return;
    }
    event.preventDefault();
    camera.zoomBy(wheelZoomFactor(event.deltaY, event.deltaMode));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!isEnabled() || event.repeat || event.metaKey || event.ctrlKey) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'q') {
      event.preventDefault();
      camera.rotateBy(-1);
    } else if (key === 'e') {
      event.preventDefault();
      camera.rotateBy(1);
    } else if (ZOOM_IN_KEYS.has(key)) {
      event.preventDefault();
      camera.zoomBy(1 / KEY_ZOOM_STEP);
    } else if (ZOOM_OUT_KEYS.has(key)) {
      event.preventDefault();
      camera.zoomBy(KEY_ZOOM_STEP);
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKeyDown);

  return {
    dispose() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
