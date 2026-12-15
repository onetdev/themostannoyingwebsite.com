import { buttonVariants, Icon } from '@maw/ui-lib';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/PageHeader';
import { Link } from '@/platform/react';
import { MandatoryExperienceInfo } from './MandatoryExperienceInfo';
import { RuntimeInfo } from './RuntimeInfo';
import { UserGrantsSettings } from './UserGrantsSettings';
import { UserPreferences } from './UserPreferences';

export async function SettingsPage() {
  const t = await getTranslations();

  return (
    <>
      <PageHeader title={t('common.navigation.settings')} />

      <div className="mb-6 flex justify-start">
        <Link
          hrefFor="experiments"
          data-slot="button"
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
          data-track="settings:experiments-link"
        >
          <Icon icon="flask" />
          {t('settings.experimentsLink')}
        </Link>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <UserPreferences />
        <UserGrantsSettings />
        <MandatoryExperienceInfo />
        <RuntimeInfo />
      </div>
    </>
  );
}
