'use client';

import { Button } from '@maw/ui-lib';
import { type RefObject, useEffect, useState } from 'react';
import type { GameState } from '#/game';
import { useTranslations } from '#/i18n/use-translations';
import { type GameSpeed, useClockControls } from '#/stores/clock-controls';

export interface DebugMenuProps {
  state: GameState;
  /** Keyboard owner element; F3 only applies while focus is inside it. */
  targetRef: RefObject<HTMLElement | null>;
  onToggleWired: () => void;
  onToggleRedpill: () => void;
  onSetTimeOverride: (value: GameState['cheats']['timeOverride']) => void;
}

/**
 * Hidden developer menu toggled with `F3`. Exposes the debug modes and clock
 * overrides without needing to type cheat codes — the typed cheats still work.
 */
export function DebugMenu({
  state,
  targetRef,
  onToggleWired,
  onToggleRedpill,
  onSetTimeOverride,
}: DebugMenuProps) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const speed = useClockControls((s) => s.speed);
  const setSpeed = useClockControls((s) => s.setSpeed);

  useEffect(() => {
    const target = targetRef.current;
    if (!target) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'F3') {
        event.preventDefault();
        setIsOpen((open) => !open);
      }
    };
    target.addEventListener('keydown', onKeyDown);
    return () => target.removeEventListener('keydown', onKeyDown);
  }, [targetRef]);

  if (!isOpen) {
    return null;
  }
  return (
    <div
      className="bg-background/95 pointer-events-auto absolute top-3 left-1/2 z-30 -translate-x-1/2 rounded-lg border p-2 text-xs shadow-lg backdrop-blur-sm"
      data-testid="egg-tower-debug-menu"
      role="dialog"
      aria-label={t('debug.menuTitle')}
    >
      <div className="mb-1.5 flex items-center justify-between gap-4 font-semibold">
        <span>{t('debug.menuTitle')}</span>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label={t('game.closeOverlay')}
          className="text-muted-foreground hover:text-foreground cursor-pointer text-[10px]"
        >
          {t('debug.close')}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant={state.cheats.wireframe ? 'default' : 'outline'}
          onClick={onToggleWired}
          data-testid="egg-tower-debug-wired"
        >
          WIRED
        </Button>
        <Button
          type="button"
          size="sm"
          variant={state.cheats.debugPaths ? 'default' : 'outline'}
          onClick={onToggleRedpill}
          data-testid="egg-tower-debug-redpill"
        >
          REDPILL
        </Button>
        <span className="text-muted-foreground mx-1">|</span>
        {(['noon', 'midnight'] as const).map((override) => (
          <Button
            key={override}
            type="button"
            size="sm"
            variant={
              state.cheats.timeOverride === override ? 'default' : 'outline'
            }
            onClick={() => onSetTimeOverride(override)}
            data-testid={`egg-tower-debug-phase-${override}`}
          >
            {t(
              `hud.dayPhase.${override === 'noon' ? 'noon' : 'night'}` as const,
            )}
          </Button>
        ))}
        <Button
          type="button"
          size="sm"
          variant={state.cheats.timeOverride === null ? 'default' : 'outline'}
          onClick={() => onSetTimeOverride(null)}
          data-testid="egg-tower-debug-phase-auto"
        >
          {t('debug.timeAuto')}
        </Button>
        <span className="text-muted-foreground mx-1">|</span>
        {([1, 2, 3] as const).map((value: GameSpeed) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={speed === value ? 'default' : 'outline'}
            onClick={() => setSpeed(value)}
            data-testid={`egg-tower-debug-speed-${value}`}
          >
            {value}×
          </Button>
        ))}
      </div>
    </div>
  );
}
