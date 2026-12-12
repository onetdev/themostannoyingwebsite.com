'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import {
  PAIN_POINT_CATEGORIES,
  PAIN_POINT_CATEGORY_CLASSES,
} from '../../pain-points';

export function ExperimentLegend() {
  const t = useTranslations();

  return (
    <div
      className="text-muted-foreground mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[10px] tracking-wider uppercase"
      data-testid="experiment-legend"
    >
      <span className="font-bold">{t('landing.experiments.legend')}</span>
      {PAIN_POINT_CATEGORIES.map((category) => (
        <span key={category} className="flex items-center gap-1.5">
          <span
            className={cn(
              'size-2 rounded-[1px]',
              PAIN_POINT_CATEGORY_CLASSES[category],
            )}
            aria-hidden="true"
          />
          {t(`landing.experiments.categories.${category}`)}
        </span>
      ))}
    </div>
  );
}
