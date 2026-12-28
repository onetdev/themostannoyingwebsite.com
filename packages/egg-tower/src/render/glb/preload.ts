import { GLB_MODEL_NAMES } from './model-names';

/**
 * Preloads every authored GLB behind the loading screen so the first scene
 * sync mounts models immediately instead of fetching them during gameplay.
 * Failures are non-fatal: a missing model leaves its runtime slot empty (the
 * same behaviour as a failed lazy load), and the rest keep loading.
 */
export interface GlbPreloadProgress {
  model: string;
  done: number;
  total: number;
}

export interface GlbPreloadResult {
  failed: readonly string[];
}

const PRELOAD_CONCURRENCY = 6;

export async function preloadGltfModels(
  onProgress?: (progress: GlbPreloadProgress) => void,
): Promise<GlbPreloadResult> {
  const total = GLB_MODEL_NAMES.length;
  const failed: string[] = [];
  let done = 0;
  let cursor = 0;

  const { loadGltfModel } = await import('./gltf');
  const workers = Array.from(
    { length: Math.min(PRELOAD_CONCURRENCY, total) },
    async () => {
      while (cursor < total) {
        const model = GLB_MODEL_NAMES[cursor];
        cursor += 1;
        if (!model) {
          continue;
        }
        try {
          await loadGltfModel(model);
        } catch {
          failed.push(model);
        }
        done += 1;
        onProgress?.({ model, done, total });
      }
    },
  );
  await Promise.all(workers);
  return { failed };
}
