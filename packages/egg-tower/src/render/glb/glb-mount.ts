import type * as THREE from 'three';
import { acquireGltfModel, type GltfInstance } from './gltf';

/**
 * Mounts an authored GLB under a runtime root.
 *
 * Every model family is GLB-first: the runtime root only holds state-driven
 * scaffolding (chickens, smoke, progress bars, egg stacks, carried goods) and
 * empty placeholder slots that the bindings swap for authored nodes. The GLB
 * is attached when its load resolves; a failed load leaves the slot empty
 * instead of drawing a duplicate procedural model, and the scaffolding keeps
 * working. GLBs are authored at game scale with their base on the origin, so
 * the mounted model lines up with the runtime root.
 */

export interface GlbMountOptions {
  /** Root the authored GLB model is mounted under. */
  root: THREE.Object3D;
  /**
   * GLB node name prefixes to keep hidden (handles glTF `_1` suffixes), for
   * authored nodes whose animated runtime counterpart replaces them.
   */
  hideNodePrefixes?: readonly string[];
  /** Called after a GLB instance is attached (bind runtime nodes here). */
  onMount?: (model: THREE.Group) => void;
  /** Called when the mounted GLB is detached or replaced. */
  onUnmount?: () => void;
}

export interface GlbMount {
  /** Requests a model variant (or `null` to detach the current one). */
  setModel(name: string | null): void;
  dispose(): void;
}

function hideGlbParts(
  model: THREE.Object3D,
  hideNodePrefixes: readonly string[],
): void {
  if (hideNodePrefixes.length === 0) {
    return;
  }
  model.traverse((object) => {
    if (object === model || object.name === '') {
      return;
    }
    if (hideNodePrefixes.some((prefix) => object.name.startsWith(prefix))) {
      object.visible = false;
    }
  });
}

export function createGlbMount({
  root,
  hideNodePrefixes = [],
  onMount,
  onUnmount,
}: GlbMountOptions): GlbMount {
  let requested: string | null = null;
  let token = 0;
  let mounted: { instance: GltfInstance; model: THREE.Group } | null = null;
  let disposed = false;

  const detachCurrent = () => {
    if (!mounted) {
      return;
    }
    mounted.model.removeFromParent();
    mounted.instance.release();
    mounted = null;
    onUnmount?.();
  };

  return {
    setModel(name: string | null) {
      if (disposed || name === requested) {
        return;
      }
      requested = name;
      const requestToken = ++token;
      if (name === null) {
        detachCurrent();
        return;
      }
      void acquireGltfModel(name)
        .then((instance) => {
          if (disposed || requestToken !== token) {
            instance.release();
            return;
          }
          const model = instance.scene;
          hideGlbParts(model, hideNodePrefixes);
          detachCurrent();
          root.add(model);
          mounted = { instance, model };
          onMount?.(model);
        })
        .catch(() => {
          // Leave the slot empty; runtime scaffolding still renders and a
          // different variant request will try again.
        });
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      token += 1;
      detachCurrent();
    },
  };
}
