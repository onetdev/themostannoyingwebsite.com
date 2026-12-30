'use client';

import { Icon } from '@maw/ui-lib';
import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { type GameState, getGoalStatus, type LoanOfferId } from '#/game';
import type { AutomationId } from '#/game/progression';
import { useTranslations } from '#/i18n/use-translations';
import {
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_SFX_VOLUME,
} from '#/stores/volume-settings';
import { restoreGameFocus } from '#/utils/game-focus';
import {
  GameInfoPanel,
  OVERLAY_PANELS,
  type OverlayPanelId,
  overlayPanelTitle,
} from './GameInfoOverlays';

interface GameOverlaysProps {
  state: GameState;
  soundEnabled?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onToggleSound?: () => void;
  onReset: () => void;
  /** Reports drawer open/close so the shell can block canvas input. */
  onOverlayOpenChange?: (isOpen: boolean) => void;
  /** Keyboard owner frame; focus returns to the canvas when a drawer closes. */
  keyboardTargetRef?: RefObject<HTMLElement | null>;
  onTakeLoan: (offerId: LoanOfferId) => void;
  onRepayLoan: (offerId: LoanOfferId, amount?: number) => void;
  onFireEmployee: (id: AutomationId) => void;
  onRefundPad?: (stationId: string) => void;
  onClaimGoal?: () => void;
  musicVolume?: number;
  sfxVolume?: number;
  onMusicVolumeChange?: (volume: number) => void;
  onSfxVolumeChange?: (volume: number) => void;
  onResetVolumes?: () => void;
}

/**
 * In-frame information overlays: an icon rail sits over the game canvas and
 * toggles slide-over drawers, keeping the farm unobstructed until asked.
 */
export function GameSidePanel({
  state,
  soundEnabled = true,
  isFullscreen = false,
  onToggleFullscreen,
  onToggleSound,
  onReset,
  onOverlayOpenChange,
  keyboardTargetRef,
  onTakeLoan,
  onRepayLoan,
  onFireEmployee,
  onRefundPad,
  onClaimGoal,
  musicVolume = DEFAULT_MUSIC_VOLUME,
  sfxVolume = DEFAULT_SFX_VOLUME,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onResetVolumes,
}: GameOverlaysProps) {
  const t = useTranslations();
  const [activePanel, setActivePanel] = useState<OverlayPanelId | null>(null);

  const closePanel = useCallback(() => {
    setActivePanel(null);
  }, []);

  useEffect(() => {
    onOverlayOpenChange?.(activePanel !== null);
  }, [activePanel, onOverlayOpenChange]);

  // Return focus to the canvas after the drawer closes so gameplay keys keep
  // working without requiring another click.
  const wasOpenRef = useRef(false);
  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = activePanel !== null;
    if (wasOpen && activePanel === null) {
      restoreGameFocus(keyboardTargetRef?.current ?? null);
    }
  }, [activePanel, keyboardTargetRef]);

  useEffect(() => {
    if (!activePanel) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePanel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePanel, closePanel]);

  const titleOf = (panel: OverlayPanelId) =>
    overlayPanelTitle(panel, (key) => t(key as never));
  const hasClaimableGoal = getGoalStatus(state).isClaimable;

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <div
        className="pointer-events-auto absolute top-14 right-2 flex flex-col gap-1"
        data-testid="egg-tower-overlay-rail"
      >
        {OVERLAY_PANELS.map(({ id, icon }) => {
          const isOpen = activePanel === id;
          const showClaimableDot = id === 'goals' && hasClaimableGoal;
          return (
            <button
              key={id}
              type="button"
              aria-expanded={isOpen}
              aria-label={titleOf(id)}
              title={titleOf(id)}
              onClick={() => (isOpen ? closePanel() : setActivePanel(id))}
              data-testid={`egg-tower-overlay-${id}`}
              className={`bg-background/85 hover:bg-background relative flex size-8 items-center justify-center rounded-lg border shadow-sm backdrop-blur-sm transition-colors sm:size-9 ${
                isOpen ? 'border-primary text-primary' : 'text-foreground'
              }`}
            >
              <Icon icon={icon} aria-hidden className="size-4" />
              {showClaimableDot ? (
                <span
                  className="bg-primary absolute top-0.5 right-0.5 size-2 rounded-full"
                  data-testid="egg-tower-goal-badge"
                  aria-hidden
                />
              ) : null}
            </button>
          );
        })}
        {onToggleFullscreen ? (
          <button
            type="button"
            aria-label={
              isFullscreen
                ? t('game.exitFullscreen')
                : t('game.enterFullscreen')
            }
            aria-pressed={isFullscreen}
            title={
              isFullscreen
                ? t('game.exitFullscreen')
                : t('game.enterFullscreen')
            }
            onClick={onToggleFullscreen}
            data-testid="egg-tower-fullscreen-toggle"
            className="bg-background/85 hover:bg-background flex size-8 items-center justify-center rounded-lg border shadow-sm backdrop-blur-sm sm:size-9"
          >
            <Icon
              icon={isFullscreen ? 'compress' : 'expand'}
              aria-hidden
              className="size-4"
            />
          </button>
        ) : null}
        <button
          type="button"
          aria-label={t('game.restart')}
          title={t('game.restart')}
          onClick={() => {
            setActivePanel(null);
            onReset();
          }}
          data-testid="egg-tower-reset"
          className="bg-background/85 hover:bg-background text-destructive flex size-8 items-center justify-center rounded-lg border shadow-sm backdrop-blur-sm sm:size-9"
        >
          <Icon icon="rotate" aria-hidden className="size-4" />
        </button>
      </div>

      {activePanel ? (
        <div
          className="bg-background/95 pointer-events-auto absolute top-14 right-12 flex max-h-[calc(100%-5.5rem)] w-[min(25rem,calc(100%-3.5rem))] flex-col overflow-hidden rounded-xl border shadow-lg backdrop-blur-sm sm:right-14"
          data-testid="egg-tower-overlay-panel"
          role="dialog"
          aria-label={titleOf(activePanel)}
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2">
            <span className="truncate text-sm font-semibold">
              {titleOf(activePanel)}
            </span>
            <button
              type="button"
              onClick={closePanel}
              aria-label={t('game.closeOverlay')}
              data-testid="egg-tower-overlay-close"
              className="text-muted-foreground hover:text-foreground flex size-6 shrink-0 items-center justify-center rounded-md text-xs"
            >
              <Icon icon="close" aria-hidden className="size-3" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3">
            <GameInfoPanel
              state={state}
              panel={activePanel}
              onTakeLoan={onTakeLoan}
              onRepayLoan={onRepayLoan}
              onFireEmployee={onFireEmployee}
              onRefundPad={onRefundPad}
              onClaimGoal={onClaimGoal}
              musicVolume={musicVolume}
              sfxVolume={sfxVolume}
              onMusicVolumeChange={onMusicVolumeChange}
              onSfxVolumeChange={onSfxVolumeChange}
              onResetVolumes={onResetVolumes}
              soundEnabled={soundEnabled}
              onToggleSound={onToggleSound}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
