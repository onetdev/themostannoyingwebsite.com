'use client';

import { Icon } from '@maw/ui-lib';
import { useTranslations } from '../../i18n/use-translations';
import { type GameSpeed, useClockControls } from '../../stores/clock-controls';

/**
 * Pause/play + 1x/2x/3x speed controls shown beside the day-night wheel.
 * Transient runtime state (not saved); opening an overlay auto-pauses and
 * restores the previous speed on close.
 */
export function HudPlayControls() {
  const t = useTranslations();
  const isPaused = useClockControls((state) => state.isPaused);
  const isAutoPaused = useClockControls((state) => state.isAutoPaused);
  const speed = useClockControls((state) => state.speed);
  const togglePaused = useClockControls((state) => state.togglePaused);
  const setSpeed = useClockControls((state) => state.setSpeed);
  const pausedNow = isPaused || isAutoPaused;

  return (
    <div
      className="pointer-events-auto flex items-center gap-1"
      data-testid="egg-tower-play-controls"
    >
      <button
        type="button"
        aria-label={pausedNow ? t('hud.resume') : t('hud.pause')}
        title={pausedNow ? t('hud.resume') : t('hud.pause')}
        aria-pressed={pausedNow}
        onClick={togglePaused}
        data-testid="egg-tower-pause-toggle"
        className="bg-background/85 hover:bg-background flex size-7 items-center justify-center rounded-md border shadow-sm backdrop-blur-sm"
      >
        <Icon
          icon={pausedNow ? 'playSolid' : 'pause'}
          aria-hidden
          className="size-3"
        />
      </button>
      {([1, 2, 3] as const).map((value: GameSpeed) => (
        <button
          key={value}
          type="button"
          aria-label={t('hud.speed', { speed: value })}
          title={t('hud.speed', { speed: value })}
          aria-pressed={speed === value}
          disabled={pausedNow}
          onClick={() => setSpeed(value)}
          data-testid={`egg-tower-speed-${value}`}
          className={`flex h-7 items-center justify-center rounded-md border px-1.5 text-[11px] font-semibold shadow-sm backdrop-blur-sm ${
            speed === value
              ? 'border-primary text-primary bg-background'
              : 'bg-background/85 hover:bg-background text-muted-foreground'
          } disabled:opacity-50`}
        >
          {value}×
        </button>
      ))}
    </div>
  );
}
