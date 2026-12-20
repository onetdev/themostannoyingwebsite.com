import * as THREE from 'three';
import type { Vec2 } from '../../game';

const CAMERA_FOV = 42;
const NEAR = 0.1;
const FAR = 120;
const FOCUS_HEIGHT = 0.6;
const FOLLOW_SPEED = 6;
const ZOOM_HEIGHT = 11.4;
const ZOOM_DISTANCE = 12.3;
// Camera pitch pointing at the farm: billboards use the opposite pitch so
// they stay upright facing the follow camera.
export const BILLBOARD_PITCH = -Math.atan2(
  ZOOM_HEIGHT - FOCUS_HEIGHT,
  ZOOM_DISTANCE,
);

export interface FollowCamera {
  camera: THREE.PerspectiveCamera;
  resize(width: number, height: number): void;
  snapTo(target: Vec2): void;
  follow(target: Vec2, deltaSeconds: number): void;
}

function responsiveScale(width: number, height: number): number {
  return Math.max(0.9, Math.min(1.45, 620 / Math.max(width, height)));
}

/**
 * Slightly zoomed, top-down follow camera. The camera keeps a fixed offset
 * from the worker and eases toward it each frame so tap-to-move and keyboard
 * movement stay centred without jitter.
 */
export function createFollowCamera(aspect = 1): FollowCamera {
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, aspect, NEAR, FAR);
  let scale = 1;
  let focus: Vec2 = { x: 0, z: 0 };

  function apply() {
    const height = ZOOM_HEIGHT * scale;
    const distance = ZOOM_DISTANCE * scale;
    camera.position.set(focus.x, height, focus.z + distance);
    camera.lookAt(focus.x, FOCUS_HEIGHT, focus.z);
    camera.updateMatrixWorld();
  }

  apply();

  return {
    camera,
    resize(width, height) {
      scale = responsiveScale(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      apply();
    },
    snapTo(target) {
      focus = { x: target.x, z: target.z };
      apply();
    },
    follow(target, deltaSeconds) {
      const t = 1 - Math.exp(-FOLLOW_SPEED * Math.max(deltaSeconds, 0));
      focus = {
        x: focus.x + (target.x - focus.x) * t,
        z: focus.z + (target.z - focus.z) * t,
      };
      apply();
    },
  };
}
