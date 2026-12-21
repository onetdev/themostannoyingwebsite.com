import * as THREE from 'three';

const acquireGltfModel = jest.fn();

jest.mock('./gltf', () => ({
  acquireGltfModel: (...args: unknown[]) => acquireGltfModel(...args),
}));

import { createGlbMount } from './glb-mount';

/** Mirrors the authored GLB layout: a single named root with model children. */
function exportedModel(): {
  scene: THREE.Group;
  modelRoot: THREE.Group;
  release: jest.Mock;
} {
  const scene = new THREE.Group();
  const modelRoot = new THREE.Group();
  modelRoot.name = 'coop';
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshToonMaterial({ name: 'coopPlank' }),
  );
  body.name = 'coopPlank-0';
  const chicken = new THREE.Group();
  chicken.name = 'chicken';
  modelRoot.add(body, chicken);
  scene.add(modelRoot);
  return { scene, modelRoot, release: jest.fn() };
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
}

function runtimeRoot(): { root: THREE.Group; scaffolding: THREE.Mesh } {
  const root = new THREE.Group();
  const scaffolding = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshToonMaterial(),
  );
  scaffolding.name = 'progress';
  root.add(scaffolding);
  return { root, scaffolding };
}

describe('createGlbMount', () => {
  beforeEach(() => {
    acquireGltfModel.mockReset();
  });

  it('mounts the loaded GLB under the root and hides authored stand-ins', async () => {
    const { scene, release } = exportedModel();
    acquireGltfModel.mockResolvedValue({ scene, release });
    const { root, scaffolding } = runtimeRoot();
    const onMount = jest.fn();
    const mount = createGlbMount({
      root,
      hideNodePrefixes: ['chicken'],
      onMount,
    });

    mount.setModel('coop-l1.glb');
    await flush();

    expect(acquireGltfModel).toHaveBeenCalledWith('coop-l1.glb');
    expect(root.children).toContain(scene);
    expect(scaffolding.visible).toBe(true);
    expect(scene.getObjectByName('chicken')?.visible).toBe(false);
    expect(onMount).toHaveBeenCalledWith(scene);
    mount.dispose();
  });

  it('deselects model variants without refetching the active one', async () => {
    const first = exportedModel();
    const second = exportedModel();
    acquireGltfModel
      .mockResolvedValueOnce({ scene: first.scene, release: first.release })
      .mockResolvedValueOnce({ scene: second.scene, release: second.release });
    const { root } = runtimeRoot();
    const onUnmount = jest.fn();
    const mount = createGlbMount({ root, onUnmount });

    mount.setModel('coop-l1.glb');
    mount.setModel('coop-l1.glb');
    await flush();
    expect(acquireGltfModel).toHaveBeenCalledTimes(1);

    mount.setModel('coop-l2.glb');
    await flush();
    expect(acquireGltfModel).toHaveBeenCalledTimes(2);
    expect(first.release).toHaveBeenCalledTimes(1);
    expect(onUnmount).toHaveBeenCalledTimes(1);
    expect(second.scene.parent).toBe(root);

    mount.setModel(null);
    expect(second.scene.parent).toBeNull();
    expect(second.release).toHaveBeenCalledTimes(1);

    mount.dispose();
    expect(onUnmount).toHaveBeenCalledTimes(2);
  });

  it('leaves the slot empty when a model fails to load', async () => {
    acquireGltfModel.mockRejectedValue(new Error('404'));
    const { root, scaffolding } = runtimeRoot();
    const onMount = jest.fn();
    const mount = createGlbMount({ root, onMount });

    mount.setModel('missing.glb');
    await flush();
    expect(root.children).toEqual([scaffolding]);
    expect(scaffolding.visible).toBe(true);
    expect(onMount).not.toHaveBeenCalled();

    // A different variant request tries again instead of reusing the failure.
    const { scene, release } = exportedModel();
    acquireGltfModel.mockResolvedValueOnce({ scene, release });
    mount.setModel('coop-l2.glb');
    await flush();
    expect(root.children).toContain(scene);
    mount.dispose();
  });

  it('drops a late load that resolves after dispose', async () => {
    const { scene, release } = exportedModel();
    let resolve: (value: unknown) => void = () => {};
    acquireGltfModel.mockReturnValue(
      new Promise((res) => {
        resolve = res;
      }),
    );
    const { root } = runtimeRoot();
    const mount = createGlbMount({ root });
    mount.setModel('coop-l1.glb');
    mount.dispose();
    resolve({ scene, release });
    await flush();
    expect(release).toHaveBeenCalledTimes(1);
    expect(scene.parent).toBeNull();
  });
});
