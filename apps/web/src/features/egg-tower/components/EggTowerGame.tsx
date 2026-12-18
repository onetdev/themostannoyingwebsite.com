'use client';

import { Icon } from '@maw/ui-lib';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type AutomationId,
  buyUpgrade,
  clearSavedState,
  createInitialState,
  type GameInput,
  type GameState,
  loadSavedState,
  saveState,
  setWorkerTarget,
  type UpgradeId,
  unlockAutomation,
  type Vec2,
} from '../game';
import { GameHud } from './GameHud';
import { GameSidePanel } from './GameSidePanel';
import { ResetFarmDialog } from './ResetFarmDialog';
import { useKeyboardMovement } from './useKeyboardMovement';

const EggTowerScene = dynamic(
  () => import('./EggTowerScene').then((module) => module.EggTowerScene),
  { ssr: false },
);

const HUD_UPDATE_INTERVAL_MS = 120;
const SAVE_INTERVAL_MS = 5000;

export function EggTowerGame() {
  const t = useTranslations('eggTower');
  const stateRef = useRef<GameState>(createInitialState());
  const movementRef = useKeyboardMovement(stateRef);
  const [hudState, setHudState] = useState<GameState>(() =>
    createInitialState(),
  );
  const [isWebglFallback, setIsWebglFallback] = useState(false);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const syncHud = useCallback((state: GameState) => {
    setHudState(state);
  }, []);

  // Restore a saved farm once on mount.
  useEffect(() => {
    const loaded = loadSavedState();
    stateRef.current = loaded;
    setHudState(loaded);
  }, []);

  // Poll the simulation for HUD updates and periodically persist progress.
  useEffect(() => {
    let lastSaved = performance.now();
    const timer = window.setInterval(() => {
      setHudState(stateRef.current);
      const now = performance.now();
      if (now - lastSaved >= SAVE_INTERVAL_MS) {
        lastSaved = now;
        saveState(stateRef.current);
      }
    }, HUD_UPDATE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      saveState(stateRef.current);
    };
  }, []);

  const handlePick = useCallback((point: Vec2) => {
    stateRef.current = setWorkerTarget(stateRef.current, point);
  }, []);

  const handleFallback = useCallback(() => {
    setIsWebglFallback(true);
  }, []);

  const handleUpgrade = useCallback(
    (id: UpgradeId) => {
      const before = stateRef.current;
      const next = buyUpgrade(before, id);
      if (next === before) {
        return;
      }
      stateRef.current = next;
      syncHud(next);
      const name = t(`upgrades.${id}.label` as const);
      setAnnouncement(
        t('announcements.upgradeBought', { name, level: next.upgrades[id] }),
      );
      saveState(next);
    },
    [syncHud, t],
  );

  const handleUnlockAutomation = useCallback(
    (id: AutomationId) => {
      const before = stateRef.current;
      const next = unlockAutomation(before, id);
      if (next === before) {
        return;
      }
      stateRef.current = next;
      syncHud(next);
      setAnnouncement(
        t('announcements.automationUnlocked', {
          name: t(`automation.${id}.label` as const),
        }),
      );
      saveState(next);
    },
    [syncHud, t],
  );

  const handleReset = useCallback(() => {
    clearSavedState();
    const fresh = createInitialState();
    stateRef.current = fresh;
    movementRef.current = { move: { x: 0, z: 0 } } as GameInput;
    syncHud(fresh);
    setIsResetDialogOpen(false);
    setAnnouncement(t('announcements.farmReset'));
  }, [movementRef, syncHud, t]);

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
                  <EggTowerScene
                    stateRef={stateRef}
                    movementRef={movementRef}
                    onPick={handlePick}
                    onFallback={handleFallback}
                  />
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
          onUpgrade={handleUpgrade}
          onUnlockAutomation={handleUnlockAutomation}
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
