'use client';

import { Icon } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useUserPreferencesStore } from '@/stores';
import { music, SfxDirector, sfx } from '../audio';
import {
  type AutomationId,
  applyCheatCode,
  type CheatCode,
  createInitialState,
  fireEmployee,
  type GameInput,
  type GameState,
  isViewerCommand,
  LOAN_OFFERS,
  type LoanOfferId,
  PURCHASE_DWELL_SECONDS,
  refundPurchasePad,
  repayLoan,
  type SimulationEvent,
  setWorkerTarget,
  takeLoan,
  type Vec2,
} from '../game';
import { useAchievementTracker } from '../hooks/useAchievementTracker';
import { useAudioPreload } from '../hooks/useAudioPreload';
import { useCheatCode } from '../hooks/useCheatCode';
import { useFullscreen } from '../hooks/useFullscreen';
import { useGameFrameSize } from '../hooks/useGameFrameSize';
import { useKeyboardMovement } from '../hooks/useKeyboardMovement';
import { useStationTitleResolver } from '../hooks/useStationTitleResolver';
import { useClockControls } from '../stores/clock-controls';
import { useEggTowerStore } from '../stores/egg-tower';
import { useEggTowerVolumeStore } from '../stores/volume-settings';
import { isEditableTarget } from '../utils/editable-target';
import { DebugFps } from './DebugFps';
import { DebugMenu } from './DebugMenu';
import { GameHud } from './GameHud';
import { GameLoadingScreen } from './GameLoadingScreen';
import { GameSidePanel } from './GameSidePanel';
import { eventToFeedEntry, useEventFeed } from './hud/HudEventFeed';
import { ModelShowcase } from './ModelShowcase';
import { ResetFarmDialog } from './ResetFarmDialog';

const EggTowerScene = dynamic(
  () => import('./EggTowerScene').then((module) => module.EggTowerScene),
  { ssr: false },
);

const HUD_UPDATE_INTERVAL_MS = 120;
const PERSIST_INTERVAL_MS = 1000;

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
  const frameRef = useRef<HTMLDivElement>(null);
  const [hudState, setHudState] = useState<GameState>(storeGame);
  const [isWebglFallback, setIsWebglFallback] = useState(false);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [isShowcaseOpen, setIsShowcaseOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const { entries: feedEntries, push: pushFeed } = useEventFeed();
  const {
    progress: audioProgress,
    isPreloaded: isAudioPreloaded,
    isFailed: isAudioPreloadFailed,
  } = useAudioPreload();
  const isModalOpen = isResetDialogOpen || isShowcaseOpen;
  const isOverlayOpenRef = useRef(false);
  // Auto-pause while any drawer or modal blocks the canvas; restore on close.
  useEffect(() => {
    useClockControls
      .getState()
      .setOverlayOpen(isModalOpen || isOverlayOpenRef.current);
  }, [isModalOpen]);
  const isModalOpenRef = useRef(isModalOpen);
  isModalOpenRef.current = isModalOpen;
  const isInputBlocked = useCallback(
    () => isModalOpenRef.current || isOverlayOpenRef.current,
    [],
  );
  const isInteractionEnabled = isAudioPreloaded && !isModalOpen;
  const movementRef = useKeyboardMovement(stateRef, {
    enabled: isInteractionEnabled,
  });
  const { isFullscreen, toggleFullscreen } = useFullscreen(frameRef);
  const enableSound = useUserPreferencesStore((state) => state.enableSound);
  const setEnableSound = useUserPreferencesStore(
    (state) => state.setEnableSound,
  );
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
  const achievements = useAchievementTracker(storeGame);

  const frameWrapperRef = useRef<HTMLDivElement>(null);
  const frameSize = useGameFrameSize(frameWrapperRef);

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

  // `F` toggles fullscreen on the game frame. The handler is skipped while a
  // dialog is open or the user is typing in a field.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.repeat ||
        isModalOpen ||
        !isAudioPreloaded
      ) {
        return;
      }
      if (event.key.toLowerCase() !== 'g') {
        return;
      }
      if (isEditableTarget(event.target)) {
        return;
      }
      // Let the browser handle fullscreen inside same-origin embeds.
      const fsTarget = frameRef.current;
      if (
        fsTarget?.requestFullscreen === undefined ||
        (typeof document !== 'undefined' &&
          document.fullscreenEnabled === false)
      ) {
        return;
      }
      event.preventDefault();
      toggleFullscreen();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAudioPreloaded, isModalOpen, toggleFullscreen]);

  const handleSimulationEvents = useCallback(
    (events: readonly SimulationEvent[], next: GameState) => {
      const previous = tickStateRef.current;
      tickStateRef.current = next;
      if (previous) {
        sfxDirectorRef.current?.process(previous, next, events);
      }
      // Keep the held-at-purchase pad loop in sync with the dwell/bank state.
      const dwell = next.purchaseDwell;
      if (!dwell || dwell.elapsed <= 0.02) {
        if (padModeRef.current !== 'none') {
          padModeRef.current = 'none';
          sfx.stopPadLoops();
        }
      } else if (dwell.elapsed < PURCHASE_DWELL_SECONDS) {
        if (padModeRef.current !== 'dwell') {
          padModeRef.current = 'dwell';
          sfx.stopPadLoops();
          sfx.startPadDwell(
            Math.max(120, (PURCHASE_DWELL_SECONDS - dwell.elapsed) * 1000),
          );
        }
      } else if (padModeRef.current !== 'bank') {
        padModeRef.current = 'bank';
        sfx.stopPadLoops();
        sfx.startPadBank();
      }
      // The data center ambience is silent until a block is built, then gets
      // louder and slightly higher-pitched with every added level (1–5).
      sfx.syncDataCenterHum(next.dataCenterLevel);
      // Feed the bottom-left event feed (3 most recent notable events).
      for (const event of events) {
        const entry = eventToFeedEntry(event);
        if (entry) {
          pushFeed(entry);
        }
      }
      // Surface truck and loan milestone announcements to the HUD. Do not
      // break on the first match: one tick can emit several events and the
      // last announcement wins.
      for (const event of events) {
        if (event.type === 'truck-arrived') {
          setAnnouncement(t('truck.arrived'));
        } else if (event.type === 'truck-sold') {
          setAnnouncement(
            t('announcements.truckSold', {
              count: event.count,
              amount: formatCurrency(event.wallet),
            }),
          );
        } else if (event.type === 'loan-milestone') {
          setAnnouncement(
            t('announcements.milestone', {
              name: t(`loan.milestone.${event.milestoneId}` as const),
            }),
          );
        }
      }
    },
    [t, pushFeed],
  );

  // Keep the transient simulation ref in step with store-driven changes
  // (hydration, reset, or another tab updating the persisted state).
  useEffect(() => {
    stateRef.current = storeGame;
    // Only resynchronise the per-tick SFX baseline when the store snapshot is
    // a different object than the last simulated frame (hydration/reset).
    if (tickStateRef.current !== storeGame) {
      tickStateRef.current = storeGame;
    }
    setHudState(storeGame);
    achievements.reset(storeGame);
  }, [storeGame, achievements.reset]);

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
      achievements.sync(current);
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
  }, [achievements.sync, hasHydrated, setGame]);

  const handlePick = useCallback((point: Vec2) => {
    stateRef.current = setWorkerTarget(stateRef.current, point);
  }, []);

  const handleFallback = useCallback(() => {
    setIsWebglFallback(true);
  }, []);

  const commitGame = useCallback(
    (next: GameState) => {
      stateRef.current = next;
      tickStateRef.current = next;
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

  const handleCheat = useCallback(
    (code: CheatCode) => {
      if (isViewerCommand(code)) {
        // Viewer-only command: toggles the showcase without touching the save.
        setIsShowcaseOpen((open) => !open);
        sfx.play('cheat-redpill', 1);
        setAnnouncement(t('announcements.cheatShowcase'));
        return;
      }
      // useCheatCode already applied the code to the transient state ref.
      const next = stateRef.current;
      commitGame(next);
      switch (code) {
        case 'hesoyam':
          sfx.play('cheat-cash');
          setAnnouncement(t('announcements.cheatHesoyam'));
          break;
        case 'iddqd':
          sfx.play('cheat-god', next.cheats.godMode ? 1 : 0);
          setAnnouncement(t('announcements.cheatIddqd'));
          break;
        case 'toobigtofail':
          sfx.play('cheat-toobigtofail');
          setAnnouncement(t('announcements.cheatToobigtofail'));
          break;
        case 'redpill':
          sfx.play('cheat-redpill', next.cheats.debugPaths ? 1 : 0);
          setAnnouncement(
            next.cheats.debugPaths
              ? t('announcements.cheatRedpillOn')
              : t('announcements.cheatRedpillOff'),
          );
          break;
        case 'wired':
          sfx.play('cheat-redpill', next.cheats.wireframe ? 1 : 0);
          setAnnouncement(
            next.cheats.wireframe
              ? t('announcements.cheatWiredOn')
              : t('announcements.cheatWiredOff'),
          );
          break;
        case 'kaboomerang':
          sfx.play('cheat-kaboomerang');
          setAnnouncement(t('announcements.cheatKaboomerang'));
          break;
        case 'whatwedointheshadows':
          sfx.play('cheat-midnight', next.cheats.timeOverride ? 1 : 0);
          setAnnouncement(
            next.cheats.timeOverride === 'midnight'
              ? t('announcements.cheatMidnightOn')
              : t('announcements.cheatMidnightOff'),
          );
          break;
        case 'itshighnoon':
          sfx.play('cheat-noon', next.cheats.timeOverride ? 1 : 0);
          setAnnouncement(
            next.cheats.timeOverride === 'noon'
              ? t('announcements.cheatNoonOn')
              : t('announcements.cheatNoonOff'),
          );
          break;
        default:
          sfx.play('cheat-cash');
          setAnnouncement(t('announcements.cheatMotherload'));
      }
    },
    [commitGame, t],
  );

  useCheatCode({
    stateRef,
    onCheat: handleCheat,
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
    const fresh = createInitialState();
    stateRef.current = fresh;
    tickStateRef.current = fresh;
    achievements.reset(fresh);
    movementRef.current = { move: { x: 0, z: 0 } } as GameInput;
    setHudState(fresh);
    resetGame();
    setIsResetDialogOpen(false);
    setAnnouncement(t('announcements.farmReset'));
  }, [achievements.reset, movementRef, resetGame, t]);

  const isSceneReady = hasHydrated && !isWebglFallback;
  const resolveStationTitle = useStationTitleResolver();

  return (
    <div
      className="flex flex-col gap-4"
      data-testid="egg-tower-game"
      data-track-section="games:egg-tower"
    >
      <div ref={frameWrapperRef} className="w-full">
        <div
          ref={frameRef}
          data-testid="egg-tower-frame"
          data-fullscreen={isFullscreen ? 'true' : undefined}
          style={
            !isFullscreen && frameSize
              ? { width: frameSize.width, height: frameSize.height }
              : undefined
          }
          className={
            isFullscreen
              ? 'bg-card relative h-dvh w-screen overflow-hidden rounded-none border-0 shadow-none'
              : 'bg-card relative mx-auto aspect-[4/5] w-full overflow-hidden rounded-xl border shadow-sm sm:aspect-[16/10] lg:aspect-[4/3]'
          }
        >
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
                {isSceneReady && isAudioPreloaded ? (
                  <EggTowerScene
                    stateRef={stateRef}
                    movementRef={movementRef}
                    isInputBlocked={isInputBlocked}
                    onPick={handlePick}
                    onFallback={handleFallback}
                    resolveStationTitle={resolveStationTitle}
                    onSimulationEvents={handleSimulationEvents}
                  />
                ) : null}
              </div>
              <GameHud state={hudState} feedEntries={feedEntries} />
              <GameSidePanel
                state={hudState}
                soundEnabled={enableSound}
                isFullscreen={isFullscreen}
                onToggleFullscreen={toggleFullscreen}
                onToggleSound={() => {
                  const nextEnableSound = !enableSound;
                  setEnableSound(nextEnableSound);
                  sfx.play('cheat-redpill', nextEnableSound ? 1 : 0);
                }}
                onReset={() => setIsResetDialogOpen(true)}
                onOverlayOpenChange={(isOpen) => {
                  isOverlayOpenRef.current = isOpen;
                  useClockControls
                    .getState()
                    .setOverlayOpen(isOpen || isModalOpenRef.current);
                }}
                onTakeLoan={handleTakeLoan}
                onRepayLoan={handleRepayLoan}
                onFireEmployee={handleFireEmployee}
                onRefundPad={handleRefundPad}
                musicVolume={musicVolume}
                sfxVolume={sfxVolume}
                onMusicVolumeChange={setMusicVolume}
                onSfxVolumeChange={setSfxVolume}
                onResetVolumes={resetVolumes}
              />
              {hudState.cheats.debugPaths ? <DebugFps /> : null}
              <DebugMenu
                state={hudState}
                onToggleWired={handleToggleWired}
                onToggleRedpill={handleToggleRedpill}
                onSetTimeOverride={handleSetTimeOverride}
              />
              {!isAudioPreloaded ? (
                <GameLoadingScreen
                  progress={audioProgress}
                  isFailed={isAudioPreloadFailed}
                />
              ) : null}
            </>
          )}
        </div>
      </div>

      <div
        aria-live="polite"
        className="sr-only"
        data-testid="egg-tower-announcement"
      >
        {announcement}
      </div>

      {isResetDialogOpen ? (
        <ResetFarmDialog
          onCancel={() => setIsResetDialogOpen(false)}
          onConfirm={handleReset}
        />
      ) : null}

      {isShowcaseOpen ? (
        <ModelShowcase onClose={() => setIsShowcaseOpen(false)} />
      ) : null}
    </div>
  );
}
