import * as THREE from 'three';

const acquireGltfModel = jest.fn();

jest.mock('./gltf', () => ({
  acquireGltfModel: (...args: unknown[]) => acquireGltfModel(...args),
}));

import { createGlbMount } from './glb-mount';

/** Mirrors the exporter layout: scene -> row root -> recentered model root. */
function exportedModel(): {
  scene: THREE.Group;
  modelRoot: THREE.Group;
  release: jest.Mock;
} {
  const scene = new THREE.Group();
  const rowRoot = new THREE.Group();
  const modelRoot = new THREE.Group();
  modelRoot.position.set(1.5, 0.2, -0.5);
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshToonMaterial({ name: 'barn' }),
  );
  body.name = 'barn-0';
  const lid = new THREE.Group();
  lid.name = 'lid';
  modelRoot.add(body, lid);
  rowRoot.add(modelRoot);
  scene.add(rowRoot);
  return { scene, modelRoot, release: jest.fn() };
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
}

function proceduralRoot(): { root: THREE.Group; procedural: THREE.Mesh } {
  const root = new THREE.Group();
  const procedural = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshToonMaterial(),
  );
  const kept = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshToonMaterial(),
  );
  kept.userData.eggTowerKeep = true;
  root.add(procedural, kept);
  return { root, procedural };
}

describe('createGlbMount', () => {
  beforeEach(() => {
    acquireGltfModel.mockReset();
  });

  it('replaces procedural visuals with a recentered GLB and keeps runtime parts', async () => {
    const { scene, modelRoot, release } = exportedModel();
    acquireGltfModel.mockResolvedValue({ scene, release });
    const { root, procedural } = proceduralRoot();
    const kept = root.children[1] as THREE.Mesh;
    const mount = createGlbMount({
      root,
      hideNodeNames: ['lid'],
      hideMaterialNames: ['kitchenFire'],
    });

    mount.setModel('barn-l1.glb');
    await flush();

    expect(acquireGltfModel).toHaveBeenCalledWith('barn-l1.glb');
    expect(procedural.visible).toBe(false);
    expect(kept.visible).toBe(true);
    expect(root.children).toContain(scene);
    // Export recentering is undone so local coordinates line up.
    expect(modelRoot.position.toArray()).toEqual([0, 0, 0]);
    expect(scene.getObjectByName('lid')?.visible).toBe(false);
    mount.dispose();
  });

  it('deselects model variants without refetching the active one', async () => {
    const first = exportedModel();
    const second = exportedModel();
    acquireGltfModel
      .mockResolvedValueOnce({ scene: first.scene, release: first.release })
      .mockResolvedValueOnce({ scene: second.scene, release: second.release });
    const { root, procedural } = proceduralRoot();
    const mount = createGlbMount({ root });

    mount.setModel('coop-l1.glb');
    mount.setModel('coop-l1.glb');
    await flush();
    expect(acquireGltfModel).toHaveBeenCalledTimes(1);
    expect(procedural.visible).toBe(false);

    mount.setModel('coop-l2.glb');
    await flush();
    expect(acquireGltfModel).toHaveBeenCalledTimes(2);
    expect(first.release).toHaveBeenCalledTimes(1);
    expect(second.scene.parent).toBe(root);

    mount.dispose();
    expect(second.release).toHaveBeenCalledTimes(1);
    expect(procedural.visible).toBe(true);
  });

  it('restores the procedural fallback when a model fails to load', async () => {
    acquireGltfModel.mockRejectedValue(new Error('404'));
    const { root, procedural } = proceduralRoot();
    const mount = createGlbMount({ root });

    mount.setModel('missing.glb');
    await flush();
    expect(procedural.visible).toBe(true);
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
    const { root } = proceduralRoot();
    const mount = createGlbMount({ root });
    mount.setModel('barn-l1.glb');
    mount.dispose();
    resolve({ scene, release });
    await flush();
    expect(release).toHaveBeenCalledTimes(1);
    expect(scene.parent).toBeNull();
  });
});
