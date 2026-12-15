'use client';

import {
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Icon,
} from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { Link } from '@/platform/react';
import { useExperimentPreferencesStore } from '@/stores';

export function ExperienceOverview() {
  const t = useTranslations();
  const { current, max } = useExperimentPreferencesStore(
    (state) => state.publicLevel,
  );
  const isReady = useExperimentPreferencesStore((state) => state.isReady);
  const allDisable = useExperimentPreferencesStore((state) => state.allDisable);

  const hasRunningExperiments = current > 0;
  const canDisableAll = isReady && hasRunningExperiments;

  return (
    <Card
      data-testid="experience-overview"
      data-hydrated={isReady ? 'true' : undefined}
      data-track-section="settings:experience"
    >
      <CardHeader>
        <CardTitle>{t('settings.experience.title')}</CardTitle>
        <CardDescription>
          {t('settings.experience.description')}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-3">
        <p
          className="font-mono text-xs font-bold tracking-wider uppercase"
          data-testid="settings-experiments-count"
        >
          {t('experimentsPage.count', { active: current, total: max })}
        </p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Link
            hrefFor="experiments"
            data-slot="button"
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
            data-track="settings:experience:manage"
          >
            <Icon icon="flask" />
            {t('settings.experience.manage')}
          </Link>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={!canDisableAll}
            onClick={allDisable}
            data-track="settings:experience:disable-all"
          >
            {t('common.action.disableAll')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
