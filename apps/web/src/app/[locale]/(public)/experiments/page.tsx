import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/PageHeader';
import { ScreensaverSettings } from '@/features/disruptions/components';
import { ExperimentsPage } from '@/features/experiments/components';
import { WebPageStructuredData } from '@/platform/seo';
import { PageLayout } from '../_components/PageLayout';

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: NextPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: 'metadata.experiments',
  });

  return {
    title: t('title'),
    description: t('description'),
  };
}

export default async function ExperimentsRoute() {
  const t = await getTranslations('experimentsPage');
  const locale = (await getLocale()) as AppLocale;

  return (
    <PageLayout route="experiments" role="main" width="wide">
      <WebPageStructuredData
        locale={locale}
        path="experiments"
        namespace="metadata.experiments"
      />
      <PageHeader
        title={t('title')}
        description={t('description')}
        share="experiments:page"
      />
      <ExperimentsPage extras={{ screensaver: <ScreensaverSettings /> }} />
    </PageLayout>
  );
}
