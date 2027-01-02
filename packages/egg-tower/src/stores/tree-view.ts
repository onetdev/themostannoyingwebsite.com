import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const TREE_VIEW_STORAGE_KEY = 'egg-tower-tree-zoom-v1';
export const TREE_MIN_ZOOM = 0.35;
export const TREE_MAX_ZOOM = 2.5;

export interface TreeViewState {
  /** Remembered zoom scale, or null until the player zooms for the first time. */
  scale: number | null;
  setScale: (scale: number) => void;
}

export function clampTreeZoom(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(TREE_MAX_ZOOM, Math.max(TREE_MIN_ZOOM, value));
}

/**
 * Persisted zoom for the purchase tree. Only the scale is remembered; the pan
 * offset is ephemeral because the tree is re-centred on each open. `scale` is
 * null until the player zooms, which lets the overlay start zoomed out to fit.
 */
export const useTreeViewStore = create<TreeViewState>()(
  persist(
    (set) => ({
      scale: null,
      setScale: (scale) => set({ scale: clampTreeZoom(scale) }),
    }),
    {
      name: TREE_VIEW_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ scale: state.scale }),
      merge: (persisted, current) => {
        const raw = (persisted ?? {}) as Partial<{ scale: unknown }>;
        const scale =
          typeof raw.scale === 'number' && Number.isFinite(raw.scale)
            ? clampTreeZoom(raw.scale)
            : null;
        return { ...current, scale };
      },
    },
  ),
);
