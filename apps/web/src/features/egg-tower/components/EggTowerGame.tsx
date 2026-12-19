'use client';

import { Icon } from '@maw/ui-lib';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { emit } from '@/platform/events/event-bus';
import {
  type CheatCode,
  createInitialState,
  type GameInput,
  type GameState,
  SKYSCRAPER_MAX_LEVEL,
  setWorkerTarget,
  type Vec2,
} from '../game';
import { useEggTowerStore } from '../store';
import { DebugFps } from './DebugFps';
import { GameHud } from './GameHud';
import { GameSidePanel } from './GameSidePanel';
import { ResetFarmDialog } from './ResetFarmDialog';
import { useCheatCode } from './useCheatCode';
import { useKeyboardMovement } from './useKeyboardMovement';

const EggTowerScene = dynamic(
  () => import('./EggTowerScene').then((module) => module.EggTowerScene),
  { ssr: false },
);

const HUD_UPDATE_INTERVAL_MS = 120;
const PERSIST_INTERVAL_MS = 1000;

interface AchievementBaseline {
  eggsSold: number;
  customersServed: number;
  loanPaid: boolean;
  towerTopped: boolean;
  fullCrew: boolean;
}

function getAchievementBaseline(state: GameState): AchievementBaseline {
  return {
    eggsSold: state.stats.eggsSold,
    customersServed: state.stats.customersServed,
    loanPaid: state.loan.remaining <= 0,
    towerTopped: state.skyscraperLevel >= SKYSCRAPER_MAX_LEVEL,
    fullCrew:
      state.automation.autoCollector &&
      state.automation.autoCook &&
      state.automation.marketRunner,
  };
}

/**
 * Emits achievement deltas when the farm advances without having cheated.
 * Any cheat permanently disqualifies the save from achievement progress.
 */
function emitAchievementProgress(
  previous: AchievementBaseline,
  next: GameState,
): void {
  if (next.gameOver || next.cheats.cheated) {
    return;
  }
  const current = getAchievementBaseline(next);
  const eggsSold = current.eggsSold - previous.eggsSold;
  if (eggsSold > 0) {
    emit('egg-tower:achievement', { kind: 'eggs-sold', amount: eggsSold });
  }
  const customersServed = current.customersServed - previous.customersServed;
  if (customersServed > 0) {
    emit('egg-tower:achievement', {
      kind: 'customers-served',
      amount: customersServed,
    });
  }
  if (current.loanPaid && !previous.loanPaid) {
    emit('egg-tower:achievement', { kind: 'loan-paid' });
  }
  if (current.towerTopped && !previous.towerTopped) {
    emit('egg-tower:achievement', { kind: 'tower-topped' });
  }
  if (current.fullCrew && !previous.fullCrew) {
    emit('egg-tower:achievement', { kind: 'full-crew' });
  }
}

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
  const achievementBaselineRef = useRef<AchievementBaseline>(
    getAchievementBaseline(storeGame),
  );

  // Keep the transient simulation ref in step with store-driven changes
  // (hydration, reset, or another tab updating the persisted state).
  useEffect(() => {
    stateRef.current = storeGame;
    setHudState(storeGame);
    achievementBaselineRef.current = getAchievementBaseline(storeGame);
  }, [storeGame]);

  // Poll the simulation for HUD updates and commit snapshots to the store on
  // a slower cadence so localStorage persistence is not hit every frame.
  useEffect(() => {
    if (!hasHydrated) {
      return;
    }
    let lastCommit = performance.now();
    const commit = () => {
      lastCommit = performance.now();
      const current = stateRef.current;
      if (current !== useEggTowerStore.getState().game) {
        setGame(current);
      }
    };
    const timer = window.setInterval(() => {
      const current = stateRef.current;
      emitAchievementProgress(achievementBaselineRef.current, current);
      achievementBaselineRef.current = getAchievementBaseline(current);
      setHudState(current);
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
  }, [hasHydrated, setGame]);

  const handlePick = useCallback((point: Vec2) => {
    stateRef.current = setWorkerTarget(stateRef.current, point);
  }, []);

  const handleFallback = useCallback(() => {
    setIsWebglFallback(true);
  }, []);

  const handleCheat = useCallback(
    (code: CheatCode) => {
      const next = stateRef.current;
      setHudState(next);
      setGame(next);
      switch (code) {
        case 'hesoyam':
          setAnnouncement(t('announcements.cheatHesoyam'));
          break;
        case 'iddqd':
          setAnnouncement(t('announcements.cheatIddqd'));
          break;
        case 'toobigtofail':
          setAnnouncement(t('announcements.cheatToobigtofail'));
          break;
        case 'redpill':
          setAnnouncement(
            next.cheats.debugPaths
              ? t('announcements.cheatRedpillOn')
              : t('announcements.cheatRedpillOff'),
          );
          break;
        default:
          setAnnouncement(t('announcements.cheatMotherload'));
      }
    },
    [setGame, t],
  );

  useCheatCode({ stateRef, onCheat: handleCheat });

  const handleReset = useCallback(() => {
    const fresh = createInitialState();
    stateRef.current = fresh;
    achievementBaselineRef.current = getAchievementBaseline(fresh);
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
                {hudState.cheats.debugPaths ? <DebugFps /> : null}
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
