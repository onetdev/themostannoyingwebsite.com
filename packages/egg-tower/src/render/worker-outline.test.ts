import * as THREE from 'three';
import { createFarmWorld } from './core/world';
import { createWorkerOutline } from './worker-outline';

interface FakeRenderer {
  autoClear: boolean;
  shadowMap: { autoUpdate: boolean };
  clearStencil: jest.Mock;
  render: jest.Mock;
}

function createFakeRenderer(): FakeRenderer & {
  materials: Array<THREE.Material | null>;
} {
  const materials: Array<THREE.Material | null> = [];
  const renderer: FakeRenderer & { materials: Array<THREE.Material | null> } = {
    autoClear: true,
    shadowMap: { autoUpdate: true },
    clearStencil: jest.fn(),
    render: jest.fn(),
    materials,
  };
  renderer.render.mockImplementation((scene: THREE.Scene) => {
    materials.push(scene.overrideMaterial);
  });
  return renderer;
}

function workerWorld(): {
  world: ReturnType<typeof createFarmWorld>;
  root: THREE.Group;
} {
  const world = createFarmWorld(null);
  const root = new THREE.Group();
  root.add(new THREE.Mesh(world.geometries.box, world.materials.worker));
  world.scene.add(root);
  return { world, root };
}

describe('worker outline', () => {
  it('masks the worker footprint then draws a warm ring behind occluders', () => {
    const { world, root } = workerWorld();
    world.scene.background = new THREE.Color(0x112233);
    world.scene.fog = new THREE.Fog(0xffffff, 1, 2);
    const outline = createWorkerOutline(root);
    const renderer = createFakeRenderer();

    outline.render(
      renderer as unknown as THREE.WebGLRenderer,
      world.scene,
      new THREE.PerspectiveCamera(),
    );
    const [footprint, ring] = renderer.materials as [
      THREE.MeshBasicMaterial,
      THREE.MeshBasicMaterial,
    ];

    // Footprint pass: stencil-only mark over the worker with no depth test.
    expect(footprint.colorWrite).toBe(false);
    expect(footprint.depthWrite).toBe(false);
    expect(footprint.depthTest).toBe(false);
    expect(footprint.stencilWrite).toBe(true);
    expect(footprint.stencilRef).toBe(1);
    expect(footprint.stencilZPass).toBe(THREE.ReplaceStencilOp);
    // Depth test is off, so the depth pass is always taken; failures keep it.
    expect(footprint.stencilZFail).toBe(THREE.KeepStencilOp);

    // Ring pass: translucent edge on back faces, behind the main depth buffer
    // and only outside the footprint (stencil == 0).
    expect(ring.side).toBe(THREE.BackSide);
    expect(ring.depthTest).toBe(true);
    expect(ring.depthFunc).toBe(THREE.GreaterDepth);
    expect(ring.depthWrite).toBe(false);
    expect(ring.stencilWrite).toBe(true);
    expect(ring.stencilWriteMask).toBe(0);
    expect(ring.stencilFunc).toBe(THREE.EqualStencilFunc);
    expect(ring.stencilRef).toBe(0);
    // Stencil-writing translates (ref/mask) into gl.stencilFunc(..., mask):
    // refMask `0xff` is stored there in three; verify the stencil ops keep it.
    expect(ring.stencilFail).toBe(THREE.KeepStencilOp);
    expect(ring.stencilZPass).toBe(THREE.KeepStencilOp);
    expect(ring.toneMapped).toBe(false);
    expect(ring.color.equals(new THREE.Color(0xfff3c4))).toBe(true);

    // The main render already cleared the stencil buffer this frame; the
    // outline doesn't clear again.
    expect(renderer.clearStencil).not.toHaveBeenCalled();
    expect(renderer.shadowMap.autoUpdate).toBe(true);
    expect(renderer.autoClear).toBe(true);
    outline.dispose();
    world.dispose();
  });

  it('skips the passes until the worker has visible model meshes', () => {
    const scene = new THREE.Scene();
    const root = new THREE.Group();
    scene.add(root);
    const outline = createWorkerOutline(root);
    const renderer = createFakeRenderer();

    outline.render(
      renderer as unknown as THREE.WebGLRenderer,
      scene,
      new THREE.PerspectiveCamera(),
    );
    expect(renderer.render).not.toHaveBeenCalled();

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(),
      new THREE.MeshBasicMaterial(),
    );
    // Hidden meshes (e.g. a not-yet-visible placeholder) don't count either.
    mesh.visible = false;
    root.add(mesh);
    outline.render(
      renderer as unknown as THREE.WebGLRenderer,
      scene,
      new THREE.PerspectiveCamera(),
    );
    expect(renderer.render).not.toHaveBeenCalled();

    mesh.visible = true;
    outline.render(
      renderer as unknown as THREE.WebGLRenderer,
      scene,
      new THREE.PerspectiveCamera(),
    );
    expect(renderer.render).toHaveBeenCalledTimes(2);
    outline.dispose();
  });

  it('hides other scene children during the passes and restores the scene', () => {
    const { world, root } = workerWorld();
    world.scene.background = new THREE.Color(0x112233);
    world.scene.fog = new THREE.Fog(0xffffff, 1, 2);
    const outline = createWorkerOutline(root);
    const renderer = createFakeRenderer();
    const seen: Array<{ isolated: boolean; background: unknown }> = [];
    renderer.render.mockImplementation((scene: THREE.Scene) => {
      seen.push({
        isolated: scene.children.every(
          (child) => child === root || !child.visible,
        ),
        background: scene.background,
      });
    });
    const originalScale = root.scale.clone();
    const originalPitch = root.rotation.clone();

    outline.render(
      renderer as unknown as THREE.WebGLRenderer,
      world.scene,
      new THREE.PerspectiveCamera(),
    );

    expect(seen).toEqual([
      { isolated: true, background: null },
      { isolated: true, background: null },
    ]);
    expect(world.scene.children.every((child) => child.visible)).toBe(true);
    expect(world.scene.background).toBeInstanceOf(THREE.Color);
    expect(world.scene.fog).toBeInstanceOf(THREE.Fog);
    expect(root.scale.equals(originalScale)).toBe(true);
    expect(root.rotation.equals(originalPitch)).toBe(true);
    // Shadows and buffer clears aren't repeated for the outline passes.
    expect(renderer.shadowMap.autoUpdate).toBe(true);
    expect(renderer.autoClear).toBe(true);
    outline.dispose();
    world.dispose();
  });
});
