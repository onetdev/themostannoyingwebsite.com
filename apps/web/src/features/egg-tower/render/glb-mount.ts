import * as THREE from 'three';
import { acquireGltfModel, type GltfInstance } from './gltf';

/**
 * Runtime swap between a procedural model subtree and its exported GLB.
 *
 * The procedural builder stays in place as the immediate/fallback visual.
 * Runtime-only children (chickens, smoke, progress bars, egg stacks, carried
 * goods) opt out of the swap with `userData.eggTowerKeep = true`; everything
 * else is hidden while a GLB is mounted. Export recenters the model root on
 * its base, so the mount resets that one offset node to reuse the original
 * local coordinates inside the runtime root.
 */

export interface GlbMountOptions {
  /** Root whose procedural visuals are replaced by the GLB. */
  root: THREE.Object3D;
  /** Exact GLB node names to keep hidden (procedural counterparts stay live). */
  hideNodeNames?: readonly string[];
  /** GLB node name prefixes to keep hidden (handles glTF `_1` suffixes). */
  hideNodePrefixes?: readonly string[];
  /** Material names in the GLB to keep hidden. */
  hideMaterialNames?: readonly string[];
  /** Called after a GLB instance is attached (bind rig nodes here). */
  onMount?: (model: THREE.Group) => void;
  /** Called when the mounted GLB is detached or replaced. */
  onUnmount?: () => void;
}

export interface GlbMount {
  /** Requests a model (or `null` to restore the procedural visual). */
  setModel(name: string | null): void;
  dispose(): void;
}

interface ProceduralMesh {
  mesh: THREE.Mesh;
  visible: boolean;
}

function isKept(object: THREE.Object3D): boolean {
  return (
    object.userData.eggTowerKeep === true ||
    object.userData.eggTowerGlbExclude === true
  );
}

function collectProceduralMeshes(root: THREE.Object3D): ProceduralMesh[] {
  const collected: ProceduralMesh[] = [];
  const walk = (object: THREE.Object3D) => {
    if (isKept(object)) {
      return;
    }
    if (object instanceof THREE.Mesh) {
      collected.push({ mesh: object, visible: object.visible });
    }
    for (const child of object.children) {
      walk(child);
    }
  };
  walk(root);
  return collected;
}

function hideGlbParts(
  model: THREE.Object3D,
  hideNodeNames: ReadonlySet<string>,
  hideNodePrefixes: readonly string[],
  hideMaterialNames: ReadonlySet<string>,
): void {
  if (
    hideNodeNames.size === 0 &&
    hideNodePrefixes.length === 0 &&
    hideMaterialNames.size === 0
  ) {
    return;
  }
  model.traverse((object) => {
    if (object === model) {
      return;
    }
    if (
      hideNodeNames.has(object.name) ||
      (object.name !== '' &&
        hideNodePrefixes.some((prefix) => object.name.startsWith(prefix)))
    ) {
      object.visible = false;
    }
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    const material = object.material;
    const list = Array.isArray(material) ? material : [material];
    if (list.some((entry) => hideMaterialNames.has(entry.name))) {
      object.visible = false;
    }
  });
}

/**
 * The exporter writes `scene -> row root -> recentered model root`. Resetting
 * the recentered root restores the original local coordinates of every child.
 */
function resetExportOffset(model: THREE.Group): void {
  const rowRoot = model.children[0];
  const modelRoot = rowRoot?.children[0];
  if (modelRoot) {
    modelRoot.position.set(0, 0, 0);
  }
}

export function createGlbMount({
  root,
  hideNodeNames = [],
  hideNodePrefixes = [],
  hideMaterialNames = [],
  onMount,
  onUnmount,
}: GlbMountOptions): GlbMount {
  const procedural = collectProceduralMeshes(root);
  const hiddenNodes = new Set(hideNodeNames);
  const hiddenMaterials = new Set(hideMaterialNames);
  let requested: string | null = null;
  let token = 0;
  let mounted: { instance: GltfInstance; model: THREE.Group } | null = null;
  let disposed = false;

  const applyProceduralVisibility = (visibleMode: 'hide' | 'restore') => {
    for (const entry of procedural) {
      entry.mesh.visible = visibleMode === 'hide' ? false : entry.visible;
    }
  };

  const detachCurrent = () => {
    if (!mounted) {
      return;
    }
    mounted.model.removeFromParent();
    mounted.instance.release();
    mounted = null;
    onUnmount?.();
  };

  const restoreProcedural = () => {
    detachCurrent();
    applyProceduralVisibility('restore');
  };

  return {
    setModel(name: string | null) {
      if (disposed || name === requested) {
        return;
      }
      requested = name;
      const requestToken = ++token;
      if (name === null) {
        restoreProcedural();
        return;
      }
      void acquireGltfModel(name)
        .then((instance) => {
          if (disposed || requestToken !== token) {
            instance.release();
            return;
          }
          const model = instance.scene;
          resetExportOffset(model);
          hideGlbParts(model, hiddenNodes, hideNodePrefixes, hiddenMaterials);
          detachCurrent();
          applyProceduralVisibility('hide');
          root.add(model);
          mounted = { instance, model };
          onMount?.(model);
        })
        .catch(() => {
          // Keep the procedural fallback when a model fails to load.
        });
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      token += 1;
      restoreProcedural();
    },
  };
}
