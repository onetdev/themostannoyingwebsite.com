'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  EXPERIMENT_REGISTRY,
  type ExperimentKey,
} from '@/platform/experiments';
import { useExperimentPreferencesStore } from '@/stores';
import { LandingSection, SectionHeading } from '../LandingSection';
import { ExperimentInspector } from './ExperimentInspector';
import { ExperimentLegend } from './ExperimentLegend';
import { ExperimentMatrix } from './ExperimentMatrix';

/**
 * The abstract experiment grid. Every cell is a real pain-point flag, so the
 * wall is a faster, more playful alternative to the settings switches.
 */
export function ExperimentWall() {
  const t = useTranslations();
  const [inspectedKey, setInspectedKey] = useState<ExperimentKey | null>(null);
  const flags = useExperimentPreferencesStore((state) => state.flags);
  const isReady = useExperimentPreferencesStore((state) => state.isReady);

  const inspectedItem =
    EXPERIMENT_REGISTRY.public.find((item) => item.key === inspectedKey) ??
    null;
  const inspectedActive = inspectedItem ? flags[inspectedItem.key] : false;

  return (
    <LandingSection
      id="experiments"
      className="scroll-mt-32"
      testId="experiment-wall"
      hydrated={isReady}
      trackSection="content:home:experiments"
      trackImpression="home:experiment-wall"
    >
      <SectionHeading
        titleId="experiments-title"
        title={t('landing.experiments.title')}
        description={t('landing.experiments.description')}
      />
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
    </LandingSection>
  );
}
