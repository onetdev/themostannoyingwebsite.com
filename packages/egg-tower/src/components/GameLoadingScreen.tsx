'use client';

import { Icon } from '@maw/ui-lib';
import type { GamePreloadProgress } from '../hooks/useGamePreload';
import { GAME_PRELOAD_TOTAL } from '../hooks/useGamePreload';
import { useTranslations } from '../i18n/use-translations';

interface GameLoadingScreenProps {
  progress: GamePreloadProgress | null;
  isFailed?: boolean;
}

function getProgressPercent(progress: GamePreloadProgress | null): number {
  if (!progress || progress.total <= 0) {
    return 6;
  }
  return Math.max(
    6,
    Math.min(100, Math.round((progress.done / progress.total) * 100)),
  );
}

/**
 * Covers the game frame while procedural audio is pre-rendered into buffers
 * and authored GLB models are fetched, so gameplay starts with every sound
 * and model ready.
 */
export function GameLoadingScreen({
  progress,
  isFailed = false,
}: GameLoadingScreenProps) {
  const t = useTranslations();
  const stage = progress?.stage ?? 'sfx';
  const percent = getProgressPercent(progress);
  const label = t(`loading.${stage}` as const, {
    done: progress?.done ?? 0,
    total: progress?.total ?? GAME_PRELOAD_TOTAL,
  });

  return (
    <div
      className="bg-card/95 absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 p-6 text-center backdrop-blur-sm"
      role="status"
      aria-live="polite"
      data-testid="egg-tower-loading"
      data-stage={stage}
    >
      <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-full">
        <Icon icon="spinner" spin aria-hidden className="size-6" />
      </span>
      <div className="space-y-1">
        <p className="text-base font-semibold">{t('loading.title')}</p>
        <p
          className="text-muted-foreground text-sm"
          data-testid="egg-tower-loading-label"
        >
          {isFailed ? t('loading.fallback') : label}
        </p>
      </div>
      <div
        className="bg-muted h-1.5 w-48 overflow-hidden rounded-full"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={t('loading.title')}
      >
        <span
          className="bg-primary block h-full rounded-full transition-[width] duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
