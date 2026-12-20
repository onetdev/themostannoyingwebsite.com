'use client';

import { Icon } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import type { AudioPreloadProgress } from '../audio/preload';
import { AUDIO_PRELOAD_TOTAL } from '../audio/preload';

interface GameLoadingScreenProps {
  progress: AudioPreloadProgress | null;
  isFailed?: boolean;
}

function getProgressPercent(progress: AudioPreloadProgress | null): number {
  if (!progress || progress.total <= 0) {
    return 8;
  }
  return Math.max(
    8,
    Math.min(100, Math.round((progress.done / progress.total) * 100)),
  );
}

/**
 * Covers the game frame while procedural audio is pre-rendered into buffers,
 * so gameplay starts with every SFX and music loop ready.
 */
export function GameLoadingScreen({
  progress,
  isFailed = false,
}: GameLoadingScreenProps) {
  const t = useTranslations('eggTower');
  const stage = progress?.stage ?? 'sfx';
  const percent = getProgressPercent(progress);
  const label = t(`loading.${stage}` as const, {
    done: progress?.done ?? 0,
    total: progress?.total ?? AUDIO_PRELOAD_TOTAL,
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
