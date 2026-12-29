import type * as THREE from 'three';
import { renderConfig } from '#/config';

/**
 * Shared camera yaw + billboard orientation state.
 *
 * The orthographic follow camera has four discrete yaw orientations (the
 * classic isometric diagonal plus 90° steps). Billboards and screen-relative
 * movement both need the *current* yaw, so it lives here as one module value
 * updated by the camera rig during a snap animation.
 */

/**
 * Euler order every billboard must use: yaw first then pitch in the camera's
 * own frame, so a yawed camera sees the sprite upright with no roll.
 */
export const BILLBOARD_ORDER = 'YXZ' as const;

let currentCameraYaw = renderConfig.camera.baseYaw;

interface YawFollower {
  object: THREE.Object3D;
  /** Extra local pitch applied before the yaw (e.g. bars tilt toward the rig). */
  basePitch: number;
}

const billboards = new Set<THREE.Object3D>();
const yawFollowers = new Set<YawFollower>();

export function getCameraYaw(): number {
  return currentCameraYaw;
}

/** Sets the current camera yaw and re-orients every registered billboard. */
export function setCameraYaw(yaw: number): void {
  if (yaw === currentCameraYaw) {
    return;
  }
  currentCameraYaw = yaw;
  for (const mesh of billboards) {
    orientBillboard(mesh, yaw);
  }
  for (const follower of yawFollowers) {
    orientYawFollower(follower, yaw);
  }
}

/** Applies the billboard rotation for a yaw (pitch + yaw in YXZ order). */
export function orientBillboard(mesh: THREE.Object3D, yaw: number): void {
  mesh.rotation.set(
    renderConfig.camera.billboardPitch,
    yaw,
    0,
    BILLBOARD_ORDER,
  );
}

/** Registers a billboard so it follows future camera yaw changes. */
export function registerBillboard(mesh: THREE.Object3D): void {
  billboards.add(mesh);
  orientBillboard(mesh, currentCameraYaw);
}

/** Removes a billboard (e.g. on scene dispose) from the yaw registry. */
export function unregisterBillboard(mesh: THREE.Object3D): void {
  billboards.delete(mesh);
}

/**
 * Removes every billboard / yaw follower in a disposed subtree so the shared
 * registries do not retain meshes from torn-down scenes (dev remounts).
 */
export function unregisterBillboardTree(root: THREE.Object3D): void {
  root.traverse((object) => {
    billboards.delete(object);
    for (const follower of yawFollowers) {
      if (follower.object === object) {
        yawFollowers.delete(follower);
      }
    }
  });
}

/** Test helper: clears the billboard registry between suites. */
export function resetBillboardRegistry(): void {
  billboards.clear();
  yawFollowers.clear();
  currentCameraYaw = renderConfig.camera.baseYaw;
}

function orientYawFollower(follower: YawFollower, yaw: number): void {
  // Tilt around local X, then yaw around world Y in YXZ order so the bar keeps
  // its screen-facing tilt under any camera orientation.
  follower.object.rotation.set(follower.basePitch, yaw, 0, BILLBOARD_ORDER);
}

/**
 * Registers an object that should face the camera like a billboard but with an
 * additional local pitch (e.g. a tilted ground bar):
 * rotation = (basePitch, cameraYaw, 0) in YXZ order.
 */
export function registerYawFollower(
  object: THREE.Object3D,
  basePitch: number,
): void {
  const follower = { object, basePitch };
  yawFollowers.add(follower);
  orientYawFollower(follower, currentCameraYaw);
}
