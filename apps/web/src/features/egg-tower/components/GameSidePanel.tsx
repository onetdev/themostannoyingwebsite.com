'use client';

import { Icon } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import type { AutomationId, GameState, LoanOfferId } from '../game';
import {
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_SFX_VOLUME,
} from '../stores/volume-settings';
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
  onTakeLoan: (offerId: LoanOfferId) => void;
  onRepayLoan: (offerId: LoanOfferId, amount?: number) => void;
  onFireEmployee: (id: AutomationId) => void;
  onRefundPad?: (stationId: string) => void;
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
  onTakeLoan,
  onRepayLoan,
  onFireEmployee,
  onRefundPad,
  musicVolume = DEFAULT_MUSIC_VOLUME,
  sfxVolume = DEFAULT_SFX_VOLUME,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onResetVolumes,
}: GameOverlaysProps) {
  const t = useTranslations('eggTower');
  const [activePanel, setActivePanel] = useState<OverlayPanelId | null>(null);

  useEffect(() => {
    onOverlayOpenChange?.(activePanel !== null);
  }, [activePanel, onOverlayOpenChange]);

  useEffect(() => {
    if (!activePanel) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActivePanel(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePanel]);

  const titleOf = (panel: OverlayPanelId) =>
    overlayPanelTitle(panel, (key) => t(key as never));

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <div
        className="pointer-events-auto absolute top-14 right-2 flex flex-col gap-1"
        data-testid="egg-tower-overlay-rail"
      >
        {OVERLAY_PANELS.map(({ id, icon }) => {
          const isOpen = activePanel === id;
          return (
            <button
              key={id}
              type="button"
              aria-expanded={isOpen}
              aria-label={titleOf(id)}
              title={titleOf(id)}
              onClick={() => setActivePanel(isOpen ? null : id)}
              data-testid={`egg-tower-overlay-${id}`}
              className={`bg-background/85 hover:bg-background flex size-8 items-center justify-center rounded-lg border shadow-sm backdrop-blur-sm transition-colors sm:size-9 ${
                isOpen ? 'border-primary text-primary' : 'text-foreground'
              }`}
            >
              <Icon icon={icon} aria-hidden className="size-4" />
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
        {onToggleSound ? (
          <button
            type="button"
            aria-label={
              soundEnabled ? t('game.muteSound') : t('game.unmuteSound')
            }
            aria-pressed={!soundEnabled}
            title={soundEnabled ? t('game.muteSound') : t('game.unmuteSound')}
            onClick={onToggleSound}
            data-testid="egg-tower-sound-toggle"
            className="bg-background/85 hover:bg-background flex size-8 items-center justify-center rounded-lg border shadow-sm backdrop-blur-sm sm:size-9"
          >
            <Icon
              icon={soundEnabled ? 'volumeHigh' : 'volumeMute'}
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
              onClick={() => setActivePanel(null)}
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
              musicVolume={musicVolume}
              sfxVolume={sfxVolume}
              onMusicVolumeChange={onMusicVolumeChange}
              onSfxVolumeChange={onSfxVolumeChange}
              onResetVolumes={onResetVolumes}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
