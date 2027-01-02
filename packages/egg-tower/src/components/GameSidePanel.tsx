'use client';

import { Icon } from '@maw/ui-lib';
import { type RefObject, useEffect, useRef } from 'react';
import type { GameState, LoanOfferId } from '#/game';
import type { AutomationId } from '#/game/progression';
import { useTranslations } from '#/i18n/use-translations';
import {
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_SFX_VOLUME,
} from '#/stores/volume-settings';
import { restoreGameFocus } from '#/utils/game-focus';
import {
  GameInfoPanel,
  type OverlayPanelId,
  overlayPanelTitle,
} from './GameInfoOverlays';

export interface GameSidePanelProps {
  state: GameState;
  /** Which drawer is open, owned by the top bar's trigger group. */
  activePanel: OverlayPanelId | null;
  onClose: () => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  /** Reports drawer open/close so the shell can block canvas input. */
  onOverlayOpenChange?: (isOpen: boolean) => void;
  /** Keyboard owner frame; focus returns to the canvas when a drawer closes. */
  keyboardTargetRef?: RefObject<HTMLElement | null>;
  onTakeLoan: (offerId: LoanOfferId) => void;
  onRepayLoan: (offerId: LoanOfferId, amount?: number) => void;
  onFireEmployee: (id: AutomationId) => void;
  onRefundPad?: (stationId: string) => void;
  onBuyStation?: (stationId: string) => void;
  onClaimGoal?: () => void;
  musicVolume?: number;
  sfxVolume?: number;
  onMusicVolumeChange?: (volume: number) => void;
  onSfxVolumeChange?: (volume: number) => void;
  onResetVolumes?: () => void;
}

/**
 * In-frame information drawer: slides over the canvas below the top bar and
 * right of the action group, closing on Escape or its close button.
 */
export function GameSidePanel({
  state,
  activePanel,
  onClose,
  soundEnabled = true,
  onToggleSound,
  onOverlayOpenChange,
  keyboardTargetRef,
  onTakeLoan,
  onRepayLoan,
  onFireEmployee,
  onRefundPad,
  onBuyStation,
  onClaimGoal,
  musicVolume = DEFAULT_MUSIC_VOLUME,
  sfxVolume = DEFAULT_SFX_VOLUME,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onResetVolumes,
}: GameSidePanelProps) {
  const t = useTranslations();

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
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePanel, onClose]);

  if (!activePanel || activePanel === 'tree') {
    return null;
  }

  const title = overlayPanelTitle(activePanel, (key) => t(key as never));
  // The loans drawer opens from the cash pill on the left, so it slides in on
  // the same side as its trigger; every other drawer opens from the right rail.
  const isLeftAnchored = activePanel === 'loan';
  const drawerPosition = isLeftAnchored
    ? 'left-2 sm:left-3'
    : 'right-2 sm:right-3';

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <div
        className={`bg-background/95 pointer-events-auto absolute top-14 ${drawerPosition} flex max-h-[calc(100%-7rem)] w-[min(25rem,calc(100%-1rem))] flex-col overflow-hidden rounded-xl border shadow-lg backdrop-blur-sm`}
        data-testid="egg-tower-overlay-panel"
        role="dialog"
        aria-label={title}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2">
          <span className="truncate text-sm font-semibold">{title}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('game.closeOverlay')}
            data-testid="egg-tower-overlay-close"
            className="text-muted-foreground hover:text-foreground flex size-6 shrink-0 items-center justify-center rounded-md text-xs"
          >
            <Icon icon="close" aria-hidden className="size-3" />
          </button>
        </div>
        <div
          className={`min-h-0 flex-1 overflow-y-auto overflow-x-hidden ${
            activePanel === 'farm' ? '' : 'p-3'
          }`}
        >
          <GameInfoPanel
            state={state}
            panel={activePanel}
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
            soundEnabled={soundEnabled}
            onToggleSound={onToggleSound}
          />
        </div>
      </div>
    </div>
  );
}
