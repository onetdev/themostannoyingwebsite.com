'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { getPainLevelClamp, useExperimentPreferencesStore } from '@/stores';

/**
 * Compact live readout of how many public experiments are currently enabled.
 * Sits in the hero so the page immediately reflects the visitor's setup.
 */
export function PainMeter() {
  const t = useTranslations('landing.hero.meter');
  const tPreferences = useTranslations('experiments.painLevels');
  const publicLevel = useExperimentPreferencesStore(
    (state) => state.publicLevel,
  );

  const percentage = Math.round(
    (publicLevel.current / Math.max(publicLevel.max, 1)) * 100,
  );
  const rating = tPreferences(
    `levelSettings.clamps.from_${getPainLevelClamp(percentage)}`,
  );

  return (
    <div
      className="border-border bg-card/70 relative flex flex-col gap-3 rounded-sm border p-4 backdrop-blur-sm"
      data-testid="pain-meter"
    >
      <div className="text-muted-foreground flex items-center justify-between font-mono text-[10px] font-bold tracking-[0.2em] uppercase">
        <span>{t('label')}</span>
        <span data-testid="pain-meter-percentage">
          {t('percentage', { percentage })}
        </span>
      </div>

      <div className="flex items-baseline gap-2">
        <span
          className="text-5xl leading-none font-black tabular-nums"
          data-testid="pain-meter-count"
        >
          {publicLevel.current}
        </span>
        <span className="text-muted-foreground font-mono text-sm">
          / {publicLevel.max}
        </span>
      </div>

      <p
        className="text-sm font-semibold text-balance"
        data-testid="pain-meter-rating"
      >
        {rating}
      </p>

      <p className="text-muted-foreground text-xs">
        {t('active', {
          active: publicLevel.current,
          total: publicLevel.max,
        })}
      </p>

      <div className="grid grid-cols-10 gap-1" aria-hidden="true">
        {Array.from({ length: publicLevel.max }, (_, index) => (
          <span
            key={index}
            className={cn(
              'h-1.5 w-full rounded-[1px]',
              index < publicLevel.current ? 'bg-primary' : 'bg-muted',
            )}
          />
        ))}
      </div>
    </div>
  );
}
