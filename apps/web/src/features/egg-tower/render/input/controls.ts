import type { FollowCamera } from '../camera/follow-camera';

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

/** Wheel delta to zoom factor; positive delta zooms out. */
const WHEEL_ZOOM_STEP = 1.0015;
/** Right-drag pixels per 90° rotation step. */
const DRAG_ROTATE_THRESHOLD = 60;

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
    camera.zoomBy(event.deltaY * WHEEL_ZOOM_STEP);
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
      camera.zoomBy(0.9);
    } else if (ZOOM_OUT_KEYS.has(key)) {
      event.preventDefault();
      camera.zoomBy(1.1);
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
