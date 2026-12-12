'use client';

import { Button } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { usePainPreferencesStore } from '@/stores';

export function ExperimentWallHeader() {
  const t = useTranslations();
  const publicLevel = usePainPreferencesStore((state) => state.publicLevel);
  const allEnable = usePainPreferencesStore((state) => state.allEnable);
  const allDisable = usePainPreferencesStore((state) => state.allDisable);

  return (
    <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-end xl:gap-6">
      <div className="flex flex-col gap-2">
        <h2
          id="experiments-title"
          className="text-3xl font-black tracking-tight sm:text-4xl"
        >
          {t('landing.experiments.title')}
        </h2>
        <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed md:text-base">
          {t('landing.experiments.description')}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground mr-1 font-mono text-[10px] font-bold tracking-[0.2em] uppercase tabular-nums">
          {t('landing.experiments.count', {
            active: publicLevel.current,
            total: publicLevel.max,
          })}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={allEnable}
          data-track="content:home:experiments:all-on"
        >
          {t('landing.experiments.actions.enableAll')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={allDisable}
          data-track="content:home:experiments:all-off"
        >
          {t('landing.experiments.actions.disableAll')}
        </Button>
      </div>
    </div>
  );
}
