'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { usePainPreferencesStore } from '@/stores';
import { PAIN_POINT_CATALOG } from '../../pain-points';
import { ExperimentInspector } from './ExperimentInspector';
import { ExperimentLegend } from './ExperimentLegend';
import { ExperimentMatrix } from './ExperimentMatrix';
import { ExperimentWallHeader } from './ExperimentWallHeader';

/**
 * The abstract experiment grid. Every cell is a real pain-point flag, so the
 * wall is a faster, more playful alternative to the settings switches.
 */
export function ExperimentWall() {
  const t = useTranslations();
  const [inspectedKey, setInspectedKey] = useState<string | null>(null);
  const flags = usePainPreferencesStore((state) => state.flags);

  const inspectedItem =
    PAIN_POINT_CATALOG.find((item) => item.key === inspectedKey) ?? null;
  const inspectedActive = inspectedItem ? flags[inspectedItem.key] : false;

  return (
    <section
      id="experiments"
      className="border-border col-span-1 scroll-mt-32 border-b py-8 lg:col-span-4 lg:py-10"
      data-testid="experiment-wall"
      data-track-section="content:home:experiments"
    >
      <ExperimentWallHeader />
      <ExperimentLegend />
      <div className="mt-4 lg:flex flex-row items-stretch">
        <ExperimentMatrix onInspect={setInspectedKey} className="flex-1" />
        <ExperimentInspector
          item={inspectedItem}
          active={inspectedActive}
          className="flex-1"
        />
      </div>
      <p className="text-muted-foreground mt-3 font-mono text-[10px] leading-relaxed tracking-wider">
        {t('landing.experiments.note')}
      </p>
    </section>
  );
}
