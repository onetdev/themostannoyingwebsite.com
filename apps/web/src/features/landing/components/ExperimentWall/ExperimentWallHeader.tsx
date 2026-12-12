'use client';

import { useTranslations } from 'next-intl';

export function ExperimentWallHeader() {
  const t = useTranslations();

  return (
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
  );
}
