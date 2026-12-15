import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/PageHeader';
import { AccountDataSettings } from './AccountDataSettings';
import { ExperienceOverview } from './ExperienceOverview';
import { NonNegotiableInfo } from './NonNegotiableInfo';
import { PrivacyDataSettings } from './PrivacyDataSettings';
import { SessionDiagnostics } from './SessionDiagnostics';
import { UserPreferences } from './UserPreferences';

export async function SettingsPage() {
  const t = await getTranslations();

  return (
    <>
      <PageHeader title={t('common.navigation.settings')} />

      <div className="flex flex-col gap-4">
        <ExperienceOverview />
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            <AccountDataSettings />
            <UserPreferences />
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <NonNegotiableInfo />
            <PrivacyDataSettings />
            <SessionDiagnostics />
          </div>
        </div>
      </div>
    </>
  );
}
