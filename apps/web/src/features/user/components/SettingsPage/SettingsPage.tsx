import { PageHeadline } from '@maw/ui-lib';
import { getTranslations } from 'next-intl/server';
import { ExperimentPreferences } from './ExperimentPreferences';
import { MandatoryExperienceInfo } from './MandatoryExperienceInfo';
import { RuntimeInfo } from './RuntimeInfo';
import { UserGrantsSettings } from './UserGrantsSettings';
import { UserPreferences } from './UserPreferences';

export async function SettingsPage() {
  const t = await getTranslations();

  return (
    <>
      <PageHeadline>{t('common.navigation.settings')}</PageHeadline>

      <div className="grid gap-3 md:grid-cols-2">
        <UserPreferences />
        <UserGrantsSettings />
        <ExperimentPreferences
          className="md:col-span-2"
          listClassName="grid gap-3 grid-cols-1 md:gap-x-10 md:grid-cols-2 lg:grid-cols-3"
        />
        <MandatoryExperienceInfo />
        <RuntimeInfo />
      </div>
    </>
  );
}
