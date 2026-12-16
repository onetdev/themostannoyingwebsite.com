import type { LanguageCode } from '@maw/content-sdk';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { CancellationPage } from '@/features/subscription/components';
import { ContentPoolsBoundary } from '@/platform/content-pools/server';
import { NOINDEX_ROBOTS } from '@/platform/seo/robots';
import { PageLayout } from '../../_components/PageLayout';

export async function generateMetadata({
  params,
}: NextPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: 'metadata.planCancellation',
  });

  return {
    title: t('title'),
    description: t('description'),
    robots: NOINDEX_ROBOTS,
  };
}

export default async function Page() {
  const locale = (await getLocale()) as LanguageCode;

  return (
    <PageLayout route="plans.cancellation" role="main" width="standard">
      <ContentPoolsBoundary lang={locale} types={['cancellation-reasons']}>
        <CancellationPage />
      </ContentPoolsBoundary>
    </PageLayout>
  );
}
