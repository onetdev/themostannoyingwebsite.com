import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { ScreensaverSettings } from '@/features/disruptions/components';
import { SettingsPage } from '@/features/settings/components';
import { WebPageStructuredData } from '@/platform/seo';
import { PageLayout } from '../_components/PageLayout';

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: NextPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'metadata.settings' });

  return {
    title: t('title'),
    description: t('description'),
  };
}

export default async function Settings() {
  const locale = (await getLocale()) as AppLocale;

  return (
    <PageLayout route="settings" role="main" width="standard">
      <WebPageStructuredData
        locale={locale}
        path="settings"
        namespace="metadata.settings"
      />
      <SettingsPage
        experimentExtras={{ screensaver: <ScreensaverSettings /> }}
      />
    </PageLayout>
  );
}
