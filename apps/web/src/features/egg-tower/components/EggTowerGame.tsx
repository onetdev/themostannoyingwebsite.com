'use client';

import { Icon } from '@maw/ui-lib';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createInitialState,
  type GameInput,
  type GameState,
  setWorkerTarget,
  type Vec2,
} from '../game';
import { useEggTowerStore } from '../store';
import { GameHud } from './GameHud';
import { GameSidePanel } from './GameSidePanel';
import { ResetFarmDialog } from './ResetFarmDialog';
import { useKeyboardMovement } from './useKeyboardMovement';

const EggTowerScene = dynamic(
  () => import('./EggTowerScene').then((module) => module.EggTowerScene),
  { ssr: false },
);

const HUD_UPDATE_INTERVAL_MS = 120;

/**
 * The scene mutates a transient ref at frame rate, then commits snapshots to
 * the local Zustand store. Components read the store; only the persist
 * middleware writes the save.
 */
export function EggTowerGame() {
  const t = useTranslations('eggTower');
  const storeGame = useEggTowerStore((state) => state.game);
  const hasHydrated = useEggTowerStore((state) => state.hasHydrated);
  const setGame = useEggTowerStore((state) => state.setGame);
  const resetGame = useEggTowerStore((state) => state.resetGame);
  const stateRef = useRef<GameState>(storeGame);
  const movementRef = useKeyboardMovement(stateRef);
  const [hudState, setHudState] = useState<GameState>(storeGame);
  const [isWebglFallback, setIsWebglFallback] = useState(false);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  // Keep the transient simulation ref in step with store-driven changes
  // (hydration, reset, or another tab updating the persisted state).
  useEffect(() => {
    stateRef.current = storeGame;
    setHudState(storeGame);
  }, [storeGame]);

  // Poll the simulation for HUD updates and commit changes to the store.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = stateRef.current;
      setHudState(current);
      if (current !== useEggTowerStore.getState().game) {
        setGame(current);
      }
    }, HUD_UPDATE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [setGame]);

  const handlePick = useCallback((point: Vec2) => {
    stateRef.current = setWorkerTarget(stateRef.current, point);
  }, []);

  const handleFallback = useCallback(() => {
    setIsWebglFallback(true);
  }, []);

  const handleReset = useCallback(() => {
    const fresh = createInitialState();
    stateRef.current = fresh;
    movementRef.current = { move: { x: 0, z: 0 } } as GameInput;
    setHudState(fresh);
    resetGame();
    setIsResetDialogOpen(false);
    setAnnouncement(t('announcements.farmReset'));
  }, [movementRef, resetGame, t]);

  const isSceneReady = hasHydrated && !isWebglFallback;

  return (
    <div
      className="flex flex-col gap-4"
      data-testid="egg-tower-game"
      data-track-section="games:egg-tower"
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-3">
          <div className="bg-card relative aspect-[4/3] w-full overflow-hidden rounded-xl border shadow-sm">
            {isWebglFallback ? (
              <div
                className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center"
                role="alert"
                data-testid="egg-tower-fallback"
              >
                <Icon icon="alertTriangle" className="size-8" />
                <p className="text-muted-foreground max-w-sm text-sm">
                  {t('game.fallback')}
                </p>
              </div>
            ) : (
              <>
                <div className="absolute inset-0">
                  {isSceneReady ? (
                    <EggTowerScene
                      stateRef={stateRef}
                      movementRef={movementRef}
                      onPick={handlePick}
                      onFallback={handleFallback}
                    />
                  ) : null}
                </div>
                <GameHud state={hudState} />
              </>
            )}
          </div>

          <p
            className="text-muted-foreground text-xs"
            data-testid="egg-tower-controls"
          >
            {t('game.controls')}
          </p>
          <div
            aria-live="polite"
            className="sr-only"
            data-testid="egg-tower-announcement"
          >
            {announcement}
          </div>
        </div>

        <GameSidePanel
          state={hudState}
          onReset={() => setIsResetDialogOpen(true)}
        />
      </div>

      {isResetDialogOpen ? (
        <ResetFarmDialog
          onCancel={() => setIsResetDialogOpen(false)}
          onConfirm={handleReset}
        />
      ) : null}
    </div>
  );
}
