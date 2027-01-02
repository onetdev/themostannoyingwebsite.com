'use client';

import { type RefObject, useEffect, useRef } from 'react';
import { uiConfig } from '#/config';

import type { GameState } from '#/game';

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
 *
 * Callbacks are read through a ref so re-rendering the game shell never tears
 * down the timers: resetting `lastCommit` on every render would starve the
 * persistence cadence and keep recreating the interval.
 */
export function useHudSync({
  isHydrated,
  stateRef,
  syncAchievements,
  onHudSnapshot,
  onPersist,
  hasStoreChanged,
}: HudSyncOptions): void {
  const handlersRef = useRef({
    syncAchievements,
    onHudSnapshot,
    onPersist,
    hasStoreChanged,
  });
  handlersRef.current = {
    syncAchievements,
    onHudSnapshot,
    onPersist,
    hasStoreChanged,
  };

  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    let lastCommit = performance.now();
    const commit = () => {
      lastCommit = performance.now();
      const current = stateRef.current;
      if (current && handlersRef.current.hasStoreChanged()) {
        handlersRef.current.onPersist(current);
      }
    };
    const timer = window.setInterval(() => {
      const current = stateRef.current;
      if (!current) {
        return;
      }
      handlersRef.current.syncAchievements(current);
      handlersRef.current.onHudSnapshot(current);
      if (performance.now() - lastCommit >= uiConfig.persistIntervalMs) {
        commit();
      }
    }, uiConfig.hudUpdateIntervalMs);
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
  }, [isHydrated, stateRef]);
}
