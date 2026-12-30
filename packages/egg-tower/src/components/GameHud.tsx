'use client';

import { Button } from '@maw/ui-lib';
import type { ReactNode } from 'react';
import { type GameState, getDayDisplay } from '#/game';
import { useTranslations } from '#/i18n/use-translations';
import { HudDayWheel } from './hud/HudDayWheel';
import { HudEventFeed, type HudFeedEntry } from './hud/HudEventFeed';
import { HudPlayControls } from './hud/HudPlayControls';
import { HudStatusIcons } from './hud/HudStatusIcons';
import { HudTopLeft } from './hud/HudTopLeft';

export interface GameHudProps {
  state: GameState;
  /** Session event history (bottom bar pill + expandable list), newest last. */
  feedEntries?: readonly HudFeedEntry[];
  /** Right side of the top bar: overlay triggers + system actions (shell-owned). */
  topBarActions?: ReactNode;
  /** Opens the loans drawer when the top-bar cash pill is clicked. */
  onOpenLoans?: () => void;
  isLoansOpen?: boolean;
  /** True while the player manually paused the farm. */
  isPaused?: boolean;
  /** Opens the reset confirmation from the game-over screen. */
  onRestart?: () => void;
}

/**
 * HTML overlay HUD. Two edge-locked bars frame the canvas, plus the bottom
 * centre controls:
 *  - top bar: cash + daily expense on the left (HudTopLeft); the top-bar
 *    actions (drawer triggers, fullscreen, settings) render on the right from the
 *    shell's TopBarActions so they share the drawer state.
 *  - bottom bar: newest event pill + expandable history on the left
 *    (HudEventFeed), active status icons on the right (HudStatusIcons).
 *  - bottom-centre: radial day-night wheel + pause/speed controls.
 */
export function GameHud({
  state,
  feedEntries = [],
  topBarActions,
  onOpenLoans,
  isLoansOpen = false,
  isPaused = false,
  onRestart,
}: GameHudProps) {
  const t = useTranslations();
  const showPausedBanner = isPaused && !state.gameOver;

  return (
    <>
      {state.gameOver ? (
        <div
          className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 bg-black/60 p-6 text-center text-white"
          role="alert"
          data-testid="egg-tower-game-over"
        >
          <h2 className="text-2xl font-bold">{t('game.gameOverTitle')}</h2>
          <p
            className="text-sm font-medium"
            data-testid="egg-tower-game-over-days"
          >
            {t('game.gameOverDays', { days: getDayDisplay(state.day) })}
          </p>
          <p className="max-w-sm text-sm">{t('game.gameOverDescription')}</p>
          {onRestart ? (
            <Button
              type="button"
              variant="default"
              onClick={onRestart}
              data-testid="egg-tower-game-over-restart"
              className="mt-2"
            >
              {t('game.restart')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {showPausedBanner ? (
        <div
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
          role="status"
          data-testid="egg-tower-paused-banner"
        >
          <div className="bg-background/85 flex flex-col items-center gap-1 rounded-xl border px-6 py-3 text-center shadow-lg backdrop-blur-sm">
            <span className="text-base font-semibold tracking-wide uppercase">
              {t('hud.pausedLabel')}
            </span>
            <span className="text-muted-foreground text-xs">
              {t('hud.pausedHint')}
            </span>
          </div>
        </div>
      ) : null}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        data-testid="egg-tower-hud"
      >
        <div
          className="bg-background/80 pointer-events-none absolute inset-x-0 top-0 z-20 flex h-12 items-center justify-between gap-2 border-b px-2 shadow-sm backdrop-blur-sm sm:px-3"
          data-testid="egg-tower-top-bar"
        >
          <HudTopLeft
            state={state}
            onOpenLoans={onOpenLoans}
            isLoansOpen={isLoansOpen}
          />
          {topBarActions}
        </div>

        <div
          className="bg-background/80 pointer-events-none absolute inset-x-0 bottom-0 z-20 flex h-12 items-center justify-between gap-2 border-t px-2 shadow-sm backdrop-blur-sm sm:px-3"
          data-testid="egg-tower-bottom-bar"
        >
          <HudEventFeed entries={[...feedEntries]} />
          <HudStatusIcons state={state} />
        </div>
      </div>

      {/* Bottom-centre group sits above the bottom bar, outside the bar's flex
          flow so the wheel stays flush with the canvas bottom edge and the
          controls stay centred over the canvas. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-1.5">
        <HudPlayControls />
        <HudDayWheel state={state} />
      </div>
    </>
  );
}
