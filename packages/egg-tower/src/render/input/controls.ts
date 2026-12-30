import { renderConfig } from '#/config';
import type { FollowCamera } from '#/render/camera/follow-camera';

/**
 * Camera + canvas input bindings for the v2 controls:
 *  - Q / E and right-drag left/right rotate the camera by 90°;
 *  - R / PageUp and F / PageDown and the scroll wheel zoom the frustum.
 *
 * Pointer picking and keyboard movement live elsewhere. Keyboard handlers are
 * scoped to the keyboard-owning game surface so keys never fire while focus is
 * outside the game. Every handler returns early when disabled (an HTML
 * overlay/modal is open), which implements the input-priority rule for the 3D
 * canvas.
 */

export interface CameraControlsOptions {
  canvas: HTMLCanvasElement;
  /** Element that owns gameplay keys (the game frame, or the canvas). */
  keyboardTarget: HTMLElement;
  camera: FollowCamera;
  /** When false, all handlers are ignored (e.g. overlay or modal is open). */
  isEnabled: () => boolean;
}

export interface CameraControls {
  dispose(): void;
}

/**
 * Converts a raw wheel event delta to a multiplicative zoom factor for the
 * visible cell span. Normalises `deltaMode` (line/page) to pixels, clamps the
 * magnitude, and applies a gentle exponential curve: positive delta zooms out.
 */
export function wheelZoomFactor(deltaY: number, deltaMode = 0): number {
  const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? 400 : 1;
  const raw = Math.max(
    -renderConfig.controls.wheelDeltaClamp,
    Math.min(renderConfig.controls.wheelDeltaClamp, deltaY * unit),
  );
  if (!Number.isFinite(raw) || raw === 0) {
    return 1;
  }
  return Math.exp(raw * renderConfig.controls.wheelZoomSensitivity);
}

const ZOOM_IN_KEYS = new Set(['r', 'pageup']);
const ZOOM_OUT_KEYS = new Set(['f', 'pagedown']);

export function bindCameraControls({
  canvas,
  keyboardTarget,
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
    if (Math.abs(delta) >= renderConfig.controls.dragRotateThreshold) {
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
    if (
      !isEnabled() ||
      event.repeat ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey
    ) {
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
      camera.zoomBy(1 / renderConfig.controls.keyZoomStep);
    } else if (ZOOM_OUT_KEYS.has(key)) {
      event.preventDefault();
      camera.zoomBy(renderConfig.controls.keyZoomStep);
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  keyboardTarget.addEventListener('keydown', onKeyDown);

  return {
    dispose() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('wheel', onWheel);
      keyboardTarget.removeEventListener('keydown', onKeyDown);
    },
  };
}
