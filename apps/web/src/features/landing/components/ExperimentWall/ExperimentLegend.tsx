'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { EXPERIMENT_CATEGORIES } from '@/platform/experiments';
import { EXPERIMENT_CATEGORY_CLASSES } from '../../experiment-wall';

export function ExperimentLegend() {
  const t = useTranslations();

  return (
    <div
      className="text-muted-foreground mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[10px] tracking-wider uppercase"
      data-testid="experiment-legend"
    >
      <span className="font-bold">{t('landing.experiments.legend')}</span>
      {EXPERIMENT_CATEGORIES.map((category) => (
        <span key={category.id} className="flex items-center gap-1.5">
          <span
            className={cn(
              'size-2 rounded-[1px]',
              EXPERIMENT_CATEGORY_CLASSES[category.id],
            )}
            aria-hidden="true"
          />
          {t(category.labelKey)}
        </span>
      ))}
    </div>
  );
}
