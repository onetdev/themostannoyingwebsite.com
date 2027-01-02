'use client';

import { formatCurrency } from '@maw/utils/formatter';
import {
  type ComponentType,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { music, purchaseSfx, SfxDirector, sfx } from '#/audio';
import {
  applyCheatCode,
  type CheatCode,
  claimGoal,
  createInitialState,
  fireEmployee,
  type GameInput,
  type GameState,
  getGoalStatus,
  getStationById,
  type LoanOfferId,
  purchaseStation,
  refundPurchasePad,
  repayLoan,
  rollIslandSeed,
  type SimulationEvent,
  setWorkerTarget,
  takeLoan,
  type Vec2,
} from '#/game';
import { LOAN_OFFERS } from '#/game/loans';
import type { AutomationId } from '#/game/progression';
import { useAchievementTracker } from '#/hooks/useAchievementTracker';
import { useCheatCode } from '#/hooks/useCheatCode';
import { useFullscreen } from '#/hooks/useFullscreen';
import { useFullscreenHotkey } from '#/hooks/useFullscreenHotkey';
import { useGamePreload } from '#/hooks/useGamePreload';
import { useHudSync } from '#/hooks/useHudSync';
import { useKeyboardMovement } from '#/hooks/useKeyboardMovement';
import { useStationTitleResolver } from '#/hooks/useStationTitleResolver';
import { useTranslations } from '#/i18n/use-translations';
import {
  selectIsManuallyPaused,
  useClockControls,
} from '#/stores/clock-controls';
import { useEggTowerStore } from '#/stores/egg-tower';
import { useEggTowerVolumeStore } from '#/stores/volume-settings';
import type { EggTowerAchievementEvent } from '#/types';
import { restoreGameFocus } from '#/utils/game-focus';
import { getCheatFeedback } from './cheat-feedback';
import type { EggTowerSceneProps } from './EggTowerScene';
import { getAnnouncementForEvents } from './event-announcements';
import { GameFrame } from './GameFrame';
import { eventToFeedEntry, useEventFeed } from './hud/HudEventFeed';
import { syncPadLoop } from './pad-sfx';
import { ResetFarmDialog } from './ResetFarmDialog';

export interface EggTowerGameProps {
  /** Scene component; hosts own the lazy-loading/SSR boundary. */
  sceneComponent: ComponentType<EggTowerSceneProps>;
  /** Host-owned sound preference. */
  enableSound: boolean;
  onEnableSoundChange: (enabled: boolean) => void;
  /** Emits achievement deltas to the host (web forwards them to the event bus). */
  onAchievement?: (event: EggTowerAchievementEvent) => void;
  /**
   * Host-provided development flag (`env.isDevelopment` in the web app,
   * `import.meta.env.DEV` in the Vite harness). Enables dev-only scene
   * recovery, the fallback reload button and the F3 debug menu; defaults off.
   */
  isDevelopment?: boolean;
}

/**
 * The scene mutates a transient ref at frame rate, then commits snapshots to
 * the local Zustand store. Components read the store; only the persist
 * middleware writes the save.
 */
export function EggTowerGame({
  sceneComponent,
  enableSound,
  onAchievement,
  onEnableSoundChange,
  isDevelopment = false,
}: EggTowerGameProps) {
  const t = useTranslations();
  const storeGame = useEggTowerStore((state) => state.game);
  const hasHydrated = useEggTowerStore((state) => state.hasHydrated);
  const setGame = useEggTowerStore((state) => state.setGame);
  const resetGame = useEggTowerStore((state) => state.resetGame);
  const stateRef = useRef<GameState>(storeGame);
  // The last snapshot this shell committed to the store. The store echo of a
  // commit is not an external change and must never move `stateRef` backwards
  // (the scene keeps advancing past the committed snapshot between commits).
  const lastCommittedRef = useRef<GameState | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [hudState, setHudState] = useState<GameState>(storeGame);
  const [isWebglFallback, setIsWebglFallback] = useState(false);
  const [sceneEpoch, setSceneEpoch] = useState(0);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const { entries: feedEntries, push: pushFeed } = useEventFeed();
  const { progress: audioProgress, isPreloaded: isAudioPreloaded } =
    useGamePreload();
  const isModalOpen = isResetDialogOpen;
  const isPaused = useClockControls(selectIsManuallyPaused);
  const isDrawerOpenRef = useRef(false);
  // Only the blocking Reset dialog auto-pauses the world. Side drawers block
  // canvas input but let the simulation (and panel countdowns) keep running.
  useEffect(() => {
    useClockControls.getState().setModalPaused(isModalOpen);
  }, [isModalOpen]);
  const isModalOpenRef = useRef(isModalOpen);
  isModalOpenRef.current = isModalOpen;
  const isInputBlocked = useCallback(
    () => isModalOpenRef.current || isDrawerOpenRef.current,
    [],
  );
  // Closing the Reset dialog restores the pause phase from before it opened.
  const isInteractionEnabled = isAudioPreloaded && !isModalOpen;
  const movementRef = useKeyboardMovement(stateRef, {
    enabled: isInteractionEnabled && !hudState.gameOver,
    isBlocked: isInputBlocked,
    targetRef: frameRef,
  });
  const { isFullscreen, toggleFullscreen } = useFullscreen(frameRef);
  const toggleSound = useCallback(() => {
    const next = !enableSound;
    onEnableSoundChange(next);
    sfx.play('cheat-redpill', next ? 1 : 0);
  }, [enableSound, onEnableSoundChange]);
  const handleDrawerOpenChange = useCallback((isOpen: boolean) => {
    isDrawerOpenRef.current = isOpen;
  }, []);
  const musicVolume = useEggTowerVolumeStore((state) => state.musicVolume);
  const sfxVolume = useEggTowerVolumeStore((state) => state.sfxVolume);
  const setMusicVolume = useEggTowerVolumeStore(
    (state) => state.setMusicVolume,
  );
  const setSfxVolume = useEggTowerVolumeStore((state) => state.setSfxVolume);
  const resetVolumes = useEggTowerVolumeStore((state) => state.resetVolumes);
  const sfxDirectorRef = useRef<SfxDirector | null>(null);
  if (!sfxDirectorRef.current) {
    sfxDirectorRef.current = new SfxDirector();
  }
  const tickStateRef = useRef<GameState | null>(null);
  const padModeRef = useRef<'none' | 'dwell' | 'bank'>('none');
  const achievements = useAchievementTracker(storeGame, onAchievement);

  // Persist hydration is skipped at module load so server and first client
  // renders match; rehydrate after mount and let the store flag readiness.
  useEffect(() => {
    void useEggTowerStore.persist.rehydrate();
  }, []);

  // Respect the global sound preference and browser autoplay rules: the audio
  // context stays locked until the first user gesture inside the game.
  useEffect(() => {
    sfx.setMuted(!enableSound);
    music.setMuted(!enableSound);
  }, [enableSound]);

  // Apply the player's saved Music/SFX levels to the runtime engines as soon
  // as hydration (or a slider change) updates them.
  useEffect(() => {
    music.setVolume(musicVolume);
    sfx.setVolume(sfxVolume);
  }, [musicVolume, sfxVolume]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const arm = () => {
      sfx.arm();
      music.arm();
    };
    window.addEventListener('pointerdown', arm, { once: true });
    window.addEventListener('keydown', arm, { once: true });
    return () => {
      window.removeEventListener('pointerdown', arm);
      window.removeEventListener('keydown', arm);
    };
  }, []);

  useEffect(() => {
    return () => {
      sfx.stopLoops();
      music.stop();
    };
  }, []);

  useFullscreenHotkey({
    targetRef: frameRef,
    enabled: isAudioPreloaded && !isModalOpen,
    isBlocked: isInputBlocked,
    onToggle: toggleFullscreen,
  });

  const handleSimulationEvents = useCallback(
    (events: readonly SimulationEvent[], next: GameState) => {
      const previous = tickStateRef.current;
      tickStateRef.current = next;
      if (previous) {
        sfxDirectorRef.current?.process(previous, next, events);
      }
      // Keep the held-at-purchase pad loop in sync with the dwell/bank state.
      padModeRef.current = syncPadLoop(padModeRef.current, next.purchaseDwell);
      // The data center ambience is silent until a block is built, then gets
      // louder and slightly higher-pitched with every added level (1–5).
      sfx.syncDataCenterHum(next.purchases['data-center']);
      // Feed the bottom-bar event history pill.
      for (const event of events) {
        const entry = eventToFeedEntry(event);
        if (entry) {
          pushFeed(entry);
        }
      }
      // Surface truck and loan milestone announcements to the HUD (last wins).
      const announcement = getAnnouncementForEvents(
        events,
        t as unknown as Parameters<typeof getAnnouncementForEvents>[1],
      );
      if (announcement) {
        setAnnouncement(announcement);
      }
    },
    [t, pushFeed],
  );

  // Keep the transient simulation ref in step with store-driven changes
  // (hydration, reset, or another tab updating the persisted state). Skip the
  // echo of a snapshot this shell just committed: the scene has already moved
  // past it, so adopting it would rewind the simulation by a few ticks.
  useEffect(() => {
    if (lastCommittedRef.current === storeGame) {
      return;
    }
    stateRef.current = storeGame;
    // Only resynchronise the per-tick SFX baseline when the store snapshot is
    // a different object than the last simulated frame (hydration/reset).
    if (tickStateRef.current !== storeGame) {
      tickStateRef.current = storeGame;
    }
    setHudState(storeGame);
    achievements.reset(storeGame);
  }, [storeGame, achievements.reset]);

  const persistSnapshot = useCallback(
    (game: GameState) => {
      lastCommittedRef.current = game;
      setGame(game);
    },
    [setGame],
  );

  // Poll the simulation for HUD updates and commit snapshots to the store on
  // a slower cadence so localStorage persistence is not hit every frame.
  useHudSync({
    isHydrated: hasHydrated,
    stateRef,
    syncAchievements: achievements.sync,
    onHudSnapshot: setHudState,
    onPersist: persistSnapshot,
    hasStoreChanged: () =>
      stateRef.current !== useEggTowerStore.getState().game,
  });

  const handlePick = useCallback((point: Vec2) => {
    stateRef.current = setWorkerTarget(stateRef.current, point);
  }, []);

  const handleFallback = useCallback(() => {
    setIsWebglFallback(true);
  }, []);

  // Dev-only recovery from the fallback screen: remount a fresh scene without
  // touching the farm state.
  const handleReloadScene = useCallback(() => {
    setIsWebglFallback(false);
    setSceneEpoch((value) => value + 1);
  }, []);

  const commitGame = useCallback(
    (next: GameState) => {
      stateRef.current = next;
      tickStateRef.current = next;
      lastCommittedRef.current = next;
      setHudState(next);
      setGame(next);
    },
    [setGame],
  );

  const handleTakeLoan = useCallback(
    (offerId: LoanOfferId) => {
      const current = stateRef.current;
      const next = takeLoan(current, offerId);
      if (next === current) {
        return;
      }
      commitGame(next);
      sfx.play('purchase-complete');
      setAnnouncement(
        t('announcements.loanTaken', {
          amount: formatCurrency(LOAN_OFFERS[offerId].principal),
        }),
      );
    },
    [commitGame, t],
  );

  const handleRepayLoan = useCallback(
    (offerId: LoanOfferId, amount?: number) => {
      const current = stateRef.current;
      const { state: next, paid } = repayLoan(current, offerId, amount);
      if (paid <= 0) {
        return;
      }
      commitGame(next);
      sfx.play('purchase-complete');
      setAnnouncement(
        t('announcements.loanRepaid', {
          amount: formatCurrency(paid),
        }),
      );
    },
    [commitGame, t],
  );

  const handleFireEmployee = useCallback(
    (id: AutomationId) => {
      const current = stateRef.current;
      if (!current.automation[id]) {
        return;
      }
      const next = fireEmployee(current, id);
      commitGame(next);
      sfx.play('employee-fired');
      setAnnouncement(
        t('automation.fired', {
          name: t(`automation.${id}.label` as const),
        }),
      );
    },
    [commitGame, t],
  );

  const handleRefundPad = useCallback(
    (stationId: string) => {
      const current = stateRef.current;
      const { state: next, refunded } = refundPurchasePad(current, stationId);
      if (refunded <= 0) {
        return;
      }
      commitGame(next);
      sfx.play('purchase-complete');
      setAnnouncement(
        t('announcements.padRefunded', {
          amount: formatCurrency(refunded),
        }),
      );
    },
    [commitGame, t],
  );

  const handleBuyStation = useCallback(
    (stationId: string) => {
      const current = stateRef.current;
      const station = getStationById(current, stationId);
      const { state: next, purchased } = purchaseStation(current, stationId);
      if (!purchased) {
        return;
      }
      commitGame(next);
      const event: SimulationEvent = {
        type: 'purchase-complete',
        stationId,
        kind: station?.kind ?? 'upgrade',
        ...(station?.purchaseId
          ? {
              purchaseId: station.purchaseId,
              level: next.purchases[station.purchaseId],
            }
          : {}),
      };
      if (station) {
        sfx.play(purchaseSfx(event, next));
      } else {
        sfx.play('purchase-complete');
      }
      const entry = eventToFeedEntry(event);
      if (entry) {
        pushFeed(entry);
      }
    },
    [commitGame, pushFeed],
  );

  const handleClaimGoal = useCallback(() => {
    const current = stateRef.current;
    const { state: next, reward } = claimGoal(current);
    if (reward <= 0) {
      return;
    }
    const { goal } = getGoalStatus(current);
    commitGame(next);
    sfx.play('achievement-unlock');
    setAnnouncement(
      t('announcements.goalClaimed', {
        title: t(`goals.items.${goal.id}.title` as const),
        amount: formatCurrency(reward),
      }),
    );
  }, [commitGame, t]);

  const handleCheat = useCallback(
    (code: CheatCode) => {
      // useCheatCode already applied the code to the transient state ref.
      const next = stateRef.current;
      commitGame(next);
      const feedback = getCheatFeedback(code, next);
      sfx.play(feedback.sound, feedback.variant);
      setAnnouncement(t(feedback.messageKey as never));
    },
    [commitGame, t],
  );

  useCheatCode({
    stateRef,
    onCheat: handleCheat,
    targetRef: frameRef,
    isBlocked: isInputBlocked,
    enabled: isInteractionEnabled,
  });

  const handleToggleWired = useCallback(() => {
    const next = applyCheatCode(stateRef.current, 'wired');
    stateRef.current = next;
    commitGame(next);
  }, [commitGame]);

  const handleToggleRedpill = useCallback(() => {
    const next = applyCheatCode(stateRef.current, 'redpill');
    stateRef.current = next;
    commitGame(next);
  }, [commitGame]);

  const handleSetTimeOverride = useCallback(
    (value: GameState['cheats']['timeOverride']) => {
      const current = stateRef.current;
      const next: GameState = {
        ...current,
        cheats: { ...current.cheats, timeOverride: value, cheated: true },
      };
      stateRef.current = next;
      commitGame(next);
    },
    [commitGame],
  );

  const handleReset = useCallback(() => {
    padModeRef.current = 'none';
    sfx.stopLoops();
    sfx.syncDataCenterHum(0);
    music.restart();
    sfx.play('farm-reset');
    sfxDirectorRef.current?.reset();
    const fresh = createInitialState(rollIslandSeed());
    stateRef.current = fresh;
    tickStateRef.current = fresh;
    achievements.reset(fresh);
    movementRef.current = { move: { x: 0, z: 0 } } as GameInput;
    setHudState(fresh);
    resetGame(fresh.islandSeed);
    setIsResetDialogOpen(false);
    setAnnouncement(t('announcements.farmReset'));
  }, [achievements.reset, movementRef, resetGame, t]);

  const handleOpenReset = useCallback(() => setIsResetDialogOpen(true), []);
  const handleCloseReset = useCallback(() => setIsResetDialogOpen(false), []);
  const wasResetDialogOpenRef = useRef(false);
  useEffect(() => {
    const wasOpen = wasResetDialogOpenRef.current;
    wasResetDialogOpenRef.current = isResetDialogOpen;
    if (wasOpen && !isResetDialogOpen) {
      restoreGameFocus(frameRef.current);
    }
  }, [isResetDialogOpen]);
  const isSceneReady = hasHydrated && !isWebglFallback;
  const resolveStationTitle = useStationTitleResolver();

  return (
    <div className="flex flex-col gap-4" data-testid="egg-tower-game">
      <GameFrame
        stateRef={stateRef}
        movementRef={movementRef}
        resolveStationTitle={resolveStationTitle}
        isWebglFallback={isWebglFallback}
        isDevelopment={isDevelopment}
        sceneEpoch={sceneEpoch}
        onReloadScene={handleReloadScene}
        isSceneReady={isSceneReady}
        isAudioPreloaded={isAudioPreloaded}
        audioProgress={audioProgress}
        hudState={hudState}
        feedEntries={feedEntries}
        isInputBlocked={isInputBlocked}
        enableSound={enableSound}
        musicVolume={musicVolume}
        sfxVolume={sfxVolume}
        onPick={handlePick}
        onFallback={handleFallback}
        onSimulationEvents={handleSimulationEvents}
        onToggleFullscreen={toggleFullscreen}
        isFullscreen={isFullscreen}
        onToggleSound={toggleSound}
        onOpenReset={handleOpenReset}
        onOverlayOpenChange={handleDrawerOpenChange}
        onTakeLoan={handleTakeLoan}
        onRepayLoan={handleRepayLoan}
        onFireEmployee={handleFireEmployee}
        onRefundPad={handleRefundPad}
        onBuyStation={handleBuyStation}
        onClaimGoal={handleClaimGoal}
        isPaused={isPaused}
        onMusicVolumeChange={setMusicVolume}
        onSfxVolumeChange={setSfxVolume}
        onResetVolumes={resetVolumes}
        onToggleWired={handleToggleWired}
        onToggleRedpill={handleToggleRedpill}
        onSetTimeOverride={handleSetTimeOverride}
        SceneComponent={sceneComponent}
        frameRef={frameRef}
      />

      <div
        aria-live="polite"
        className="sr-only"
        data-testid="egg-tower-announcement"
      >
        {announcement}
      </div>

      {isResetDialogOpen ? (
        <ResetFarmDialog onCancel={handleCloseReset} onConfirm={handleReset} />
      ) : null}
    </div>
  );
}
