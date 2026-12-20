'use client';

import { Icon } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { emit } from '@/platform/events/event-bus';
import { useUserPreferencesStore } from '@/stores';
import {
  type AudioPreloadProgress,
  music,
  preloadAudio,
  SfxDirector,
  sfx,
  useEggTowerVolumeStore,
} from '../audio';
import {
  AUTOMATION_ORDER,
  type AutomationId,
  areAllLoansPaidOff,
  type CheatCode,
  createInitialState,
  fireEmployee,
  type GameInput,
  type GameState,
  LOAN_OFFERS,
  type LoanOfferId,
  PURCHASE_DWELL_SECONDS,
  repayLoan,
  type SimulationEvent,
  SKYSCRAPER_MAX_LEVEL,
  setWorkerTarget,
  takeLoan,
  type Vec2,
} from '../game';
import type { StationTitleResolver } from '../render/scene';
import { useEggTowerStore } from '../store';
import { DebugFps } from './DebugFps';
import { GameHud } from './GameHud';
import { GameLoadingScreen } from './GameLoadingScreen';
import { GameSidePanel } from './GameSidePanel';
import { ModelShowcase } from './ModelShowcase';
import { ResetFarmDialog } from './ResetFarmDialog';
import { useCheatCode } from './useCheatCode';
import { useFullscreen } from './useFullscreen';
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
    loanPaid: areAllLoansPaidOff(state),
    towerTopped: state.skyscraperLevel >= SKYSCRAPER_MAX_LEVEL,
    fullCrew: AUTOMATION_ORDER.every((id) => state.automation[id]),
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
  let unlocked = false;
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
    unlocked = true;
  }
  if (current.towerTopped && !previous.towerTopped) {
    emit('egg-tower:achievement', { kind: 'tower-topped' });
    unlocked = true;
  }
  if (current.fullCrew && !previous.fullCrew) {
    emit('egg-tower:achievement', { kind: 'full-crew' });
    unlocked = true;
  }
  if (unlocked) {
    sfx.play('achievement-unlock');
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
  const frameRef = useRef<HTMLDivElement>(null);
  const [hudState, setHudState] = useState<GameState>(storeGame);
  const [isWebglFallback, setIsWebglFallback] = useState(false);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [isShowcaseOpen, setIsShowcaseOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [audioProgress, setAudioProgress] =
    useState<AudioPreloadProgress | null>(null);
  const [isAudioPreloaded, setIsAudioPreloaded] = useState(false);
  const [isAudioPreloadFailed, setIsAudioPreloadFailed] = useState(false);
  const isModalOpen = isResetDialogOpen || isShowcaseOpen;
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
  const sfxDirectorRef = useRef<SfxDirector | null>(null);
  if (!sfxDirectorRef.current) {
    sfxDirectorRef.current = new SfxDirector();
  }
  const simulationStateRef = useRef<GameState | null>(null);
  const tickStateRef = useRef<GameState | null>(null);
  const padModeRef = useRef<'none' | 'dwell' | 'bank'>('none');
  const achievementBaselineRef = useRef<AchievementBaseline>(
    getAchievementBaseline(storeGame),
  );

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

  // The OST playlist runs continuously once armed; it no longer follows the
  // day/night phase.
  useEffect(() => {
    if (isAudioPreloaded) {
      music.setPlaying(true);
    }
  }, [isAudioPreloaded]);

  // Pre-render every SFX and music loop behind the loading screen so gameplay
  // never synthesizes audio at runtime. Never blocks forever: offline
  // failures fall back to live synthesis and a safety timeout releases the UI.
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      if (!cancelled) {
        setIsAudioPreloaded(true);
      }
    }, 8_000);
    void preloadAudio((progress) => {
      if (!cancelled) {
        setAudioProgress(progress);
      }
    }).then((result) => {
      if (cancelled) {
        return;
      }
      if (!result.ok) {
        setIsAudioPreloadFailed(true);
      }
      setIsAudioPreloaded(true);
    });
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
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
      if (event.key.toLowerCase() !== 'f') {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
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
      sfx.syncDataCenterHum(next.skyscraperLevel);
      // Surface truck arrival and payout announcements to the HUD.
      for (const event of events) {
        if (event.type === 'truck-arrived') {
          setAnnouncement(t('truck.arrived'));
          break;
        }
        if (event.type === 'truck-sold') {
          setAnnouncement(
            t('announcements.truckSold', {
              count: event.count,
              amount: formatCurrency(event.wallet),
            }),
          );
          break;
        }
      }
    },
    [t],
  );

  // Keep the transient simulation ref in step with store-driven changes
  // (hydration, reset, or another tab updating the persisted state).
  useEffect(() => {
    stateRef.current = storeGame;
    simulationStateRef.current = storeGame;
    // Only resynchronise the per-tick SFX baseline when the store snapshot is
    // a different object than the last simulated frame (hydration/reset).
    if (tickStateRef.current !== storeGame) {
      tickStateRef.current = storeGame;
    }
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

  const handleTakeLoan = useCallback(
    (offerId: LoanOfferId) => {
      const current = stateRef.current;
      const next = takeLoan(current, offerId);
      if (next === current) {
        return;
      }
      stateRef.current = next;
      tickStateRef.current = next;
      setHudState(next);
      setGame(next);
      sfx.play('purchase-complete');
      setAnnouncement(
        t('announcements.loanTaken', {
          amount: formatCurrency(LOAN_OFFERS[offerId].principal),
        }),
      );
    },
    [setGame, t],
  );

  const handleRepayLoan = useCallback(
    (offerId: LoanOfferId, amount?: number) => {
      const current = stateRef.current;
      const { state: next, paid } = repayLoan(current, offerId, amount);
      if (paid <= 0) {
        return;
      }
      stateRef.current = next;
      tickStateRef.current = next;
      setHudState(next);
      setGame(next);
      sfx.play('purchase-complete');
      setAnnouncement(
        t('announcements.loanRepaid', {
          amount: formatCurrency(paid),
        }),
      );
    },
    [setGame, t],
  );

  const handleFireEmployee = useCallback(
    (id: AutomationId) => {
      const current = stateRef.current;
      if (!current.automation[id]) {
        return;
      }
      const next = fireEmployee(current, id);
      stateRef.current = next;
      tickStateRef.current = next;
      setHudState(next);
      setGame(next);
      sfx.play('employee-fired');
      setAnnouncement(
        t('automation.fired', {
          name: t(`automation.${id}.label` as const),
        }),
      );
    },
    [setGame, t],
  );

  const handleCheat = useCallback(
    (code: CheatCode) => {
      if (code === 'youspinmeround') {
        // Viewer-only command: toggles the showcase without touching the save.
        setIsShowcaseOpen((open) => !open);
        sfx.play('cheat-redpill', 1);
        setAnnouncement(t('announcements.cheatShowcase'));
        return;
      }
      // useCheatCode already applied the code to the transient state ref.
      const next = stateRef.current;
      tickStateRef.current = next;
      setHudState(next);
      setGame(next);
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
        case 'kaboomerang':
          sfx.play('cheat-kaboomerang');
          setAnnouncement(t('announcements.cheatKaboomerang'));
          break;
        default:
          sfx.play('cheat-cash');
          setAnnouncement(t('announcements.cheatMotherload'));
      }
    },
    [setGame, t],
  );

  useCheatCode({
    stateRef,
    onCheat: handleCheat,
    enabled: isInteractionEnabled,
  });

  const handleReset = useCallback(() => {
    padModeRef.current = 'none';
    sfx.stopLoops();
    sfx.syncDataCenterHum(0);
    music.restart();
    sfx.play('farm-reset');
    sfxDirectorRef.current?.reset();
    const fresh = createInitialState();
    stateRef.current = fresh;
    simulationStateRef.current = fresh;
    tickStateRef.current = fresh;
    achievementBaselineRef.current = getAchievementBaseline(fresh);
    movementRef.current = { move: { x: 0, z: 0 } } as GameInput;
    setHudState(fresh);
    resetGame();
    setIsResetDialogOpen(false);
    setAnnouncement(t('announcements.farmReset'));
  }, [movementRef, resetGame, t]);

  const isSceneReady = hasHydrated && !isWebglFallback;

  const resolveStationTitle = useCallback<StationTitleResolver>(
    (station) => {
      const upgradeId = station.id.replace('upgrade-', '');
      if (station.kind === 'upgrade') {
        return {
          title: t(`station.upgrades.${upgradeId}` as never),
          lockedLabel: t('station.locked'),
        };
      }
      if (station.kind === 'plot') {
        return {
          title: t('station.coop', {
            number: Number(station.id.replace('plot-', '')) + 1,
          }),
          lockedLabel: t('station.locked'),
        };
      }
      if (station.kind === 'coop-hen') {
        return { title: t('station.hen'), lockedLabel: t('station.locked') };
      }
      if (station.kind === 'coop-quota') {
        return { title: t('station.quota'), lockedLabel: t('station.locked') };
      }
      if (station.kind === 'coop-storage') {
        return {
          title: t('station.storage'),
          lockedLabel: t('station.locked'),
        };
      }
      if (station.kind === 'skyscraper') {
        return { title: t('station.tower'), lockedLabel: t('station.locked') };
      }
      if (station.kind === 'barn-plot') {
        return { title: t('station.barn'), lockedLabel: t('station.locked') };
      }
      if (station.kind === 'silo') {
        return { title: t('station.silo'), lockedLabel: t('station.locked') };
      }
      if (station.kind === 'scythe') {
        return { title: t('station.scythe'), lockedLabel: t('station.locked') };
      }
      if (station.kind === 'bakery') {
        return { title: t('station.bakery'), lockedLabel: t('station.locked') };
      }
      if (station.kind === 'dairy') {
        return { title: t('station.dairy'), lockedLabel: t('station.locked') };
      }
      const id = station.id.replace('automation-', '');
      return {
        title: t(`station.automation.${id}` as never),
        lockedLabel: t('station.locked'),
      };
    },
    [t],
  );

  return (
    <div
      className="flex flex-col gap-4"
      data-testid="egg-tower-game"
      data-track-section="games:egg-tower"
    >
      <div
        ref={frameRef}
        data-testid="egg-tower-frame"
        data-fullscreen={isFullscreen ? 'true' : undefined}
        className={
          isFullscreen
            ? 'bg-card relative h-screen w-screen overflow-hidden rounded-none border-0 shadow-none'
            : 'bg-card relative aspect-[4/5] w-full overflow-hidden rounded-xl border shadow-sm sm:aspect-[16/10] lg:aspect-[4/3]'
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
                  onPick={handlePick}
                  onFallback={handleFallback}
                  resolveStationTitle={resolveStationTitle}
                  onSimulationEvents={handleSimulationEvents}
                />
              ) : null}
            </div>
            <GameHud state={hudState} />
            <GameSidePanel
              state={hudState}
              soundEnabled={enableSound}
              isFullscreen={isFullscreen}
              onToggleFullscreen={toggleFullscreen}
              onToggleSound={() => {
                setEnableSound(!enableSound);
                sfx.play('cheat-redpill', enableSound ? 0 : 1);
              }}
              onReset={() => setIsResetDialogOpen(true)}
              onTakeLoan={handleTakeLoan}
              onRepayLoan={handleRepayLoan}
              onFireEmployee={handleFireEmployee}
              musicVolume={musicVolume}
              sfxVolume={sfxVolume}
              onMusicVolumeChange={setMusicVolume}
              onSfxVolumeChange={setSfxVolume}
            />
            {hudState.cheats.debugPaths ? <DebugFps /> : null}
            {!isAudioPreloaded ? (
              <GameLoadingScreen
                progress={audioProgress}
                isFailed={isAudioPreloadFailed}
              />
            ) : null}
          </>
        )}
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
