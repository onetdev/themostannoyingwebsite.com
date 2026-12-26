import * as THREE from 'three';

/**
 * Occlusion outline for the player character.
 *
 * The follow camera is top-down, so buildings can hide the worker completely.
 * Instead of a full post-processing chain, this adds two depth/stencil passes
 * right after the main scene render (the renderer must be created with
 * `stencil: true`):
 *
 * 1. Footprint mask — the worker subtree is drawn with no color/depth writes
 *    and the depth test off, writing stencil ref 1 over its full screen
 *    footprint (including parts hidden behind a building).
 * 2. Outline ring — the worker subtree is drawn slightly inflated, back faces
 *    only, where the stencil is still 0 (outside the real footprint) and the
 *    inflated surface sits behind what the main pass drew there
 *    (`GreaterDepth`). Back faces of the inflated shape cover its whole
 *    silhouette, so only the band outside the real footprint remains: a thin
 *    warm ring around the worker.
 *
 * The ring only passes the depth test where the main pass rendered something
 * closer than the inflated worker (a building, truck, stand, ...). With the
 * worker out in the open, the depth buffer holds the ground behind it, so no
 * ring is drawn. Passes are skipped until the worker subtree has visible
 * meshes (e.g. while `worker.glb` is still loading).
 */

const OUTLINE_COLOR = 0xfff3c4;
const OUTLINE_SCALE_XZ = 1.35;
const OUTLINE_SCALE_Y = 1.12;
/** Keeps the inflated bottom face just above the ground plane. */
const OUTLINE_LIFT_Y = 0.03;
const STENCIL_FOOTPRINT = 1;

export interface WorkerOutline {
  /** Draws the outline after the main scene render. */
  render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ): void;
  dispose(): void;
}

function hasVisibleMesh(root: THREE.Object3D): boolean {
  let found = false;
  root.traverse((object) => {
    if (found || !(object instanceof THREE.Mesh)) {
      return;
    }
    // Count a mesh only when every ancestor up to the root is visible.
    let visible = object.visible;
    let parent = object.parent;
    while (visible && parent && parent !== root) {
      visible = parent.visible;
      parent = parent.parent;
    }
    found = visible;
  });
  return found;
}

function createFootprintMaterial(): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    stencilWrite: true,
    stencilFunc: THREE.AlwaysStencilFunc,
    stencilRef: STENCIL_FOOTPRINT,
    stencilFuncMask: 0xff,
    stencilWriteMask: 0xff,
    stencilFail: THREE.KeepStencilOp,
    stencilZFail: THREE.KeepStencilOp,
    stencilZPass: THREE.ReplaceStencilOp,
    fog: false,
    toneMapped: false,
  });
  material.userData.eggTowerOwned = true;
  return material;
}

function createRingMaterial(): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    color: OUTLINE_COLOR,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    // Deeper than what the main pass rendered at this pixel (an occluder).
    depthFunc: THREE.GreaterDepth,
    // Test the stencil against 0 (outside the worker footprint) without
    // modifying it.
    stencilWrite: true,
    stencilWriteMask: 0x00,
    stencilFunc: THREE.EqualStencilFunc,
    stencilRef: 0,
    stencilFuncMask: 0xff,
    stencilFail: THREE.KeepStencilOp,
    stencilZFail: THREE.KeepStencilOp,
    stencilZPass: THREE.KeepStencilOp,
    fog: false,
    toneMapped: false,
  });
  material.userData.eggTowerOwned = true;
  return material;
}

/**
 * Hides the rest of the scene so the mask/outline passes only draw the worker
 * subtree, and nulls the background/fog so no clear or fog tint leaks into
 * the passes. Returns a cleanup restoring every touched field.
 */
function isolateWorker(scene: THREE.Scene, workerRoot: THREE.Object3D) {
  const hidden: THREE.Object3D[] = [];
  for (const child of scene.children) {
    if (child === workerRoot || !child.visible) {
      continue;
    }
    hidden.push(child);
    child.visible = false;
  }
  const previousBackground = scene.background;
  const previousFog = scene.fog;
  scene.background = null;
  scene.fog = null;
  return () => {
    for (const child of hidden) {
      child.visible = true;
    }
    scene.background = previousBackground;
    scene.fog = previousFog;
  };
}

export function createWorkerOutline(workerRoot: THREE.Object3D): WorkerOutline {
  const footprint = createFootprintMaterial();
  const ring = createRingMaterial();

  function drawPass(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    material: THREE.Material,
  ): void {
    const previousOverride = scene.overrideMaterial;
    scene.overrideMaterial = material;
    renderer.render(scene, camera);
    scene.overrideMaterial = previousOverride;
  }

  function render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ): void {
    if (!workerRoot.parent || !hasVisibleMesh(workerRoot)) {
      return;
    }

    // Don't re-render shadow maps or clear the main color/depth/stencil
    // buffers; only the stencil footprint and the ring are added. The main
    // render already cleared stencil to 0 this frame.
    const previousShadowAutoUpdate = renderer.shadowMap.autoUpdate;
    const previousAutoClear = renderer.autoClear;
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = false;

    const restoreScene = isolateWorker(scene, workerRoot);
    const previousScale = workerRoot.scale.clone();
    const previousY = workerRoot.position.y;
    try {
      // 1. Mark the worker's full screen footprint in the stencil buffer.
      drawPass(renderer, scene, camera, footprint);

      // 2. Draw the inflated back faces only outside that footprint and only
      //    behind whatever occludes the worker. Lift the inflated shape a hair
      //    so its bottom face stays in front of the ground below the feet
      //    instead of z-fighting into a false ring.
      workerRoot.scale.set(
        previousScale.x * OUTLINE_SCALE_XZ,
        previousScale.y * OUTLINE_SCALE_Y,
        previousScale.z * OUTLINE_SCALE_XZ,
      );
      workerRoot.position.y = previousY + OUTLINE_LIFT_Y;
      drawPass(renderer, scene, camera, ring);
    } finally {
      workerRoot.position.y = previousY;
      workerRoot.scale.copy(previousScale);
      restoreScene();
      renderer.autoClear = previousAutoClear;
      renderer.shadowMap.autoUpdate = previousShadowAutoUpdate;
    }
  }

  return {
    render,
    dispose() {
      footprint.dispose();
      ring.dispose();
    },
  };
}
