/**
 * Explicit status machine for the Egg Tower preload sequence.
 *
 * `loading` -> `done` (success or safety timeout) | `failed` (audio preload
 * reported a failure; the game still unlocks and falls back to live synthesis).
 */
export type PreloadStatus = 'loading' | 'done' | 'failed';

export type PreloadEvent =
  'PRELOAD_SUCCEEDED' | 'PRELOAD_FAILED' | 'SAFETY_TIMEOUT';

export function transitionPreloadStatus(
  status: PreloadStatus,
  event: PreloadEvent,
): PreloadStatus {
  if (status !== 'loading') {
    return status;
  }
  switch (event) {
    case 'PRELOAD_SUCCEEDED':
    case 'SAFETY_TIMEOUT':
      return 'done';
    case 'PRELOAD_FAILED':
      return 'failed';
  }
}

export const isPreloadUnlocked = (status: PreloadStatus): boolean =>
  status !== 'loading';
