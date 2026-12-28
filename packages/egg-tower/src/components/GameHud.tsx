'use client';

import type { GameState } from '../game';
import { useTranslations } from '../i18n/use-translations';
import { HudDayWheel } from './hud/HudDayWheel';
import { HudEventFeed, type HudFeedEntry } from './hud/HudEventFeed';
import { HudPlayControls } from './hud/HudPlayControls';
import { HudStatusIcons } from './hud/HudStatusIcons';
import { HudTopLeft } from './hud/HudTopLeft';

export interface GameHudProps {
  state: GameState;
  /** Last three notable events (bottom-left feed), newest last. */
  feedEntries?: readonly HudFeedEntry[];
}

/**
 * HTML overlay HUD. Regions, per the v2 spec:
 *  - top-left: cash + daily expense (HudTopLeft)
 *  - top-right: overlay trigger rail (GameSidePanel, rendered by the shell)
 *  - bottom-left: three-event feed
 *  - bottom-centre: radial day-night wheel + pause/speed controls
 *  - bottom-right: six conditional status icons
 */
export function GameHud({ state, feedEntries = [] }: GameHudProps) {
  const t = useTranslations();

  return (
    <>
      {state.gameOver ? (
        <div
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/60 p-6 text-center text-white"
          role="alert"
          data-testid="egg-tower-game-over"
        >
          <h2 className="text-2xl font-bold">{t('game.gameOverTitle')}</h2>
          <p className="max-w-sm text-sm">{t('game.gameOverDescription')}</p>
        </div>
      ) : null}
      <div
        className="pointer-events-none absolute inset-0 z-10 p-3"
        data-testid="egg-tower-hud"
      >
        <div className="absolute top-3 left-3">
          <HudTopLeft state={state} />
        </div>

        <div className="absolute bottom-3 left-3">
          <HudEventFeed entries={[...feedEntries]} />
        </div>

        <div className="absolute right-3 bottom-3">
          <HudStatusIcons state={state} />
        </div>
      </div>
      {/* Bottom-centre group sits outside the padded HUD box so the flat edge
          of the half-circle wheel rests flush against the frame bottom. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-1.5">
        <HudPlayControls />
        <HudDayWheel state={state} />
      </div>
    </>
  );
}
