import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { PageHeader } from '@/components/PageHeader';
import type { ExperimentKey } from '@/platform/experiments';
import { ExperimentPreferences } from './ExperimentPreferences';
import { MandatoryExperienceInfo } from './MandatoryExperienceInfo';
import { RuntimeInfo } from './RuntimeInfo';
import { UserGrantsSettings } from './UserGrantsSettings';
import { UserPreferences } from './UserPreferences';

export type SettingsPageProps = {
  /** Feature-owned experiment panels, composed by the route. */
  experimentExtras?: Partial<Record<ExperimentKey, ReactNode>>;
};

export async function SettingsPage({ experimentExtras }: SettingsPageProps) {
  const t = await getTranslations();

  return (
    <>
      <PageHeader title={t('common.navigation.settings')} />

      <div className="grid gap-3 md:grid-cols-2">
        <UserPreferences />
        <UserGrantsSettings />
        <ExperimentPreferences
          className="md:col-span-2"
          listClassName="grid gap-3 grid-cols-1 md:gap-x-10 md:grid-cols-2 lg:grid-cols-3"
          extras={experimentExtras}
        />
        <MandatoryExperienceInfo />
        <RuntimeInfo />
      </div>
    </>
  );
}
