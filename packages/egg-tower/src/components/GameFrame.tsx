'use client';

import { Icon } from '@maw/ui-lib';
import {
  type ComponentType,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type {
  GameInput,
  GameState,
  LoanOfferId,
  SimulationEvent,
  Vec2,
} from '#/game';
import type { AutomationId } from '#/game/progression';
import { useGameFrameSize } from '#/hooks/useGameFrameSize';
import type { GamePreloadProgress } from '#/hooks/useGamePreload';
import { useTranslations } from '#/i18n/use-translations';
import type { StationTitleResolver } from '#/render/scene';
import { useClockControls } from '#/stores/clock-controls';
import { DebugFps } from './DebugFps';
import { DebugMenu, type DebugMenuProps } from './DebugMenu';
import type { EggTowerSceneProps } from './EggTowerScene';
import { GameHud } from './GameHud';
import type { OverlayPanelId } from './GameInfoOverlays';
import { GameLoadingScreen } from './GameLoadingScreen';
import { GameSidePanel } from './GameSidePanel';
import type { HudFeedEntry } from './hud/HudEventFeed';
import { TopBarActions } from './hud/TopBarActions';
import { PurchaseTreeOverlay } from './overlays/purchase-tree/purchase-tree-overlay';

interface DevelopmentDebugMenuProps extends DebugMenuProps {
  isDevelopment: boolean;
}

function DevelopmentDebugMenu({
  isDevelopment,
  ...props
}: DevelopmentDebugMenuProps) {
  if (!isDevelopment) {
    return null;
  }
  return <DebugMenu {...props} />;
}

export interface GameFrameProps {
  stateRef: RefObject<GameState>;
  movementRef: RefObject<GameInput>;
  resolveStationTitle: StationTitleResolver;
  isWebglFallback: boolean;
  /** Host-provided development flag (scene recovery, reload and F3 menu). */
  isDevelopment?: boolean;
  /** Bumped to remount the scene without resetting farm state (dev reload). */
  sceneEpoch?: number;
  onReloadScene?: () => void;
  isSceneReady: boolean;
  isAudioPreloaded: boolean;
  audioProgress: GamePreloadProgress;
  hudState: GameState;
  feedEntries: readonly HudFeedEntry[];
  isInputBlocked: () => boolean;
  enableSound: boolean;
  musicVolume: number;
  sfxVolume: number;
  onPick: (point: Vec2) => void;
  onFallback: () => void;
  onSimulationEvents: (
    events: readonly SimulationEvent[],
    next: GameState,
  ) => void;
  onToggleFullscreen: () => void;
  isFullscreen: boolean;
  onToggleSound: () => void;
  onOpenReset: () => void;
  onOverlayOpenChange: (isOpen: boolean) => void;
  onTakeLoan: (offerId: LoanOfferId) => void;
  onRepayLoan: (offerId: LoanOfferId, amount?: number) => void;
  onFireEmployee: (id: AutomationId) => void;
  onRefundPad: (stationId: string) => void;
  onBuyStation: (stationId: string) => void;
  onClaimGoal: () => void;
  /** True while the player manually paused the farm. */
  isPaused?: boolean;
  onMusicVolumeChange: (volume: number) => void;
  onSfxVolumeChange: (volume: number) => void;
  onResetVolumes: () => void;
  onToggleWired: () => void;
  onToggleRedpill: () => void;
  onSetTimeOverride: (value: GameState['cheats']['timeOverride']) => void;
  SceneComponent: ComponentType<EggTowerSceneProps>;
  frameRef: RefObject<HTMLDivElement | null>;
}

/** The rendered game frame (canvas, HUD, drawers, debug chrome). */
export function GameFrame({
  stateRef,
  movementRef,
  resolveStationTitle,
  isWebglFallback,
  isDevelopment = false,
  sceneEpoch = 0,
  onReloadScene,
  isSceneReady,
  isAudioPreloaded,
  audioProgress,
  hudState,
  feedEntries,
  isInputBlocked,
  enableSound,
  musicVolume,
  sfxVolume,
  onPick,
  onFallback,
  onSimulationEvents,
  onToggleFullscreen,
  isFullscreen,
  onToggleSound,
  onOpenReset,
  onOverlayOpenChange,
  onTakeLoan,
  onRepayLoan,
  onFireEmployee,
  onRefundPad,
  onBuyStation,
  onClaimGoal,
  isPaused = false,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onResetVolumes,
  onToggleWired,
  onToggleRedpill,
  onSetTimeOverride,
  SceneComponent,
  frameRef,
}: GameFrameProps) {
  const t = useTranslations();
  const frameWrapperRef = useRef<HTMLDivElement>(null);
  const frameSize = useGameFrameSize(frameWrapperRef);
  const showScene = isSceneReady && isAudioPreloaded;
  const showFps = hudState.cheats.debugPaths;
  const showLoading = !isAudioPreloaded;
  const [activePanel, setActivePanel] = useState<OverlayPanelId | null>(null);
  const togglePanel = useCallback((panel: OverlayPanelId) => {
    setActivePanel((current) => (current === panel ? null : panel));
  }, []);
  const closePanel = useCallback(() => setActivePanel(null), []);
  const isTreeOpen = activePanel === 'tree';
  // The purchase tree is a full-frame overlay: opening it pauses the clock,
  // and closing restores whatever pause intent the player had before.
  useEffect(() => {
    useClockControls.getState().setOverlayPaused(isTreeOpen);
    return () => {
      if (isTreeOpen) {
        useClockControls.getState().setOverlayPaused(false);
      }
    };
  }, [isTreeOpen]);
  // Escape closes the tree overlay, matching the side drawers.
  useEffect(() => {
    if (!isTreeOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePanel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTreeOpen, closePanel]);
  // Game over closes any open drawer; the overlay covers the frame.
  useEffect(() => {
    if (hudState.gameOver) {
      setActivePanel(null);
    }
  }, [hudState.gameOver]);
  const handleReset = useCallback(() => {
    setActivePanel(null);
    onOpenReset();
  }, [onOpenReset]);
  const frameClassName = isFullscreen
    ? 'bg-card relative h-dvh w-screen overflow-hidden rounded-none border-0 shadow-none'
    : 'bg-card relative mx-auto aspect-[4/5] w-full overflow-hidden rounded-xl border shadow-sm sm:aspect-[16/10] lg:aspect-[4/3]';
  const frameStyle =
    !isFullscreen && frameSize
      ? { width: frameSize.width, height: frameSize.height }
      : undefined;

  return (
    <div ref={frameWrapperRef} className="w-full">
      <div
        ref={frameRef}
        data-testid="egg-tower-frame"
        data-keyboard-owner=""
        data-fullscreen={isFullscreen ? 'true' : undefined}
        style={frameStyle}
        className={frameClassName}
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
            {isDevelopment && onReloadScene ? (
              <button
                type="button"
                onClick={onReloadScene}
                data-testid="egg-tower-fallback-reload"
                className="bg-background hover:bg-muted rounded-md border px-3 py-1.5 text-xs shadow-sm transition-colors cursor-pointer"
              >
                {t('game.reloadCanvas')}
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="absolute inset-0">
              {showScene ? (
                <SceneComponent
                  key={`${hudState.islandSeed}:${sceneEpoch}`}
                  stateRef={stateRef}
                  movementRef={movementRef}
                  isInputBlocked={isInputBlocked}
                  onPick={onPick}
                  onFallback={onFallback}
                  resolveStationTitle={resolveStationTitle}
                  islandSeed={hudState.islandSeed}
                  onSimulationEvents={onSimulationEvents}
                  keyboardTargetRef={frameRef}
                  isDevelopment={isDevelopment}
                />
              ) : null}
            </div>
            <GameHud
              state={hudState}
              feedEntries={[...feedEntries]}
              topBarActions={
                <TopBarActions
                  state={hudState}
                  activePanel={activePanel}
                  isFullscreen={isFullscreen}
                  onTogglePanel={togglePanel}
                  onToggleFullscreen={onToggleFullscreen}
                  onReset={handleReset}
                />
              }
              onOpenLoans={() => togglePanel('loan')}
              isLoansOpen={activePanel === 'loan'}
              isPaused={isPaused}
              onRestart={onOpenReset}
            />
            {isTreeOpen ? (
              <PurchaseTreeOverlay
                state={hudState}
                onBuyStation={onBuyStation}
                onRefundPad={onRefundPad}
                onClose={closePanel}
              />
            ) : null}
            <GameSidePanel
              state={hudState}
              activePanel={activePanel}
              onClose={closePanel}
              soundEnabled={enableSound}
              onToggleSound={onToggleSound}
              onOverlayOpenChange={onOverlayOpenChange}
              keyboardTargetRef={frameRef}
              onTakeLoan={onTakeLoan}
              onRepayLoan={onRepayLoan}
              onFireEmployee={onFireEmployee}
              onRefundPad={onRefundPad}
              onBuyStation={onBuyStation}
              onClaimGoal={onClaimGoal}
              musicVolume={musicVolume}
              sfxVolume={sfxVolume}
              onMusicVolumeChange={onMusicVolumeChange}
              onSfxVolumeChange={onSfxVolumeChange}
              onResetVolumes={onResetVolumes}
            />
            {showFps ? <DebugFps /> : null}
            <DevelopmentDebugMenu
              isDevelopment={isDevelopment}
              state={hudState}
              targetRef={frameRef}
              onToggleWired={onToggleWired}
              onToggleRedpill={onToggleRedpill}
              onSetTimeOverride={onSetTimeOverride}
            />
            {showLoading ? (
              <GameLoadingScreen progress={audioProgress} />
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
