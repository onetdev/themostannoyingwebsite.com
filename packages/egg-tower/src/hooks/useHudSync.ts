'use client';

import { type RefObject, useEffect } from 'react';
import { EGG_TOWER_CONFIG } from '#/config';
import type { GameState } from '#/game';

const HUD_UPDATE_INTERVAL_MS = EGG_TOWER_CONFIG.ui.hudUpdateIntervalMs;
const PERSIST_INTERVAL_MS = EGG_TOWER_CONFIG.ui.persistIntervalMs;

export interface HudSyncOptions {
  isHydrated: boolean;
  stateRef: RefObject<GameState>;
  syncAchievements: (state: GameState) => void;
  onHudSnapshot: (state: GameState) => void;
  onPersist: (state: GameState) => void;
  hasStoreChanged: () => boolean;
}

/**
 * Polls the transient simulation ref for HUD updates and commits snapshots to
 * the persistent store on a slower cadence (plus on page hide), so
 * localStorage is not written every frame. Extracted from the game shell to
 * keep its render component readable.
 */
export function useHudSync({
  isHydrated,
  stateRef,
  syncAchievements,
  onHudSnapshot,
  onPersist,
  hasStoreChanged,
}: HudSyncOptions): void {
  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    let lastCommit = performance.now();
    const commit = () => {
      lastCommit = performance.now();
      const current = stateRef.current;
      if (current && hasStoreChanged()) {
        onPersist(current);
      }
    };
    const timer = window.setInterval(() => {
      const current = stateRef.current;
      if (!current) {
        return;
      }
      syncAchievements(current);
      onHudSnapshot(current);
      if (performance.now() - lastCommit >= PERSIST_INTERVAL_MS) {
        commit();
      }
    }, HUD_UPDATE_INTERVAL_MS);
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        commit();
      }
    };
    const onPageHide = () => commit();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [
    isHydrated,
    stateRef,
    syncAchievements,
    onHudSnapshot,
    onPersist,
    hasStoreChanged,
  ]);
}
