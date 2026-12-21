import * as THREE from 'three';

/**
 * Shared articulated-figure rig. Humanoid meshes are authored in the Blender
 * GLBs (`worker.glb`, `employee-l*.glb`, `customer-l*.glb`); runtime code only
 * animates the named rig nodes through this interface.
 */
export interface FigureRig {
  root: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  head: THREE.Object3D;
}

/**
 * Empty rig nodes used until a GLB figure mounts and `bindFigureRig` swaps in
 * the authored nodes. Keeping the same shape means animation code runs
 * unchanged before the model loads.
 */
export function createFigureRig(root: THREE.Group): FigureRig {
  const node = (name: string, x: number, y: number): THREE.Object3D => {
    const object = new THREE.Object3D();
    object.name = name;
    object.position.set(x, y, 0);
    root.add(object);
    return object;
  };
  return {
    root,
    leftArm: node('leftArm', -0.28, 1.14),
    rightArm: node('rightArm', 0.28, 1.14),
    leftLeg: node('leftLeg', -0.13, 0.62),
    rightLeg: node('rightLeg', 0.13, 0.62),
    head: node('head', 0, 1.52),
  };
}

/**
 * Applies a simple walking cycle to the rig. `phase` is the animation clock.
 */
export function animateFigure(
  rig: FigureRig,
  phase: number,
  moving: boolean,
  amplitude = 0.5,
): void {
  const swing = moving ? Math.sin(phase) * amplitude : 0;
  rig.leftLeg.rotation.x = swing;
  rig.rightLeg.rotation.x = -swing;
  rig.leftArm.rotation.x = -swing * 0.8;
  rig.rightArm.rotation.x = swing * 0.8;
}
