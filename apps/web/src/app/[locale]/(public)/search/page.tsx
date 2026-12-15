import type { LanguageCode } from '@maw/content-sdk';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { SearchPage } from '@/features/search/components';
import { ContentPoolsBoundary } from '@/platform/content-pools/server';
import { NOINDEX_ROBOTS } from '@/platform/seo/robots';
import { PageLayout } from '../_components/PageLayout';

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: NextPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'metadata.search' });

  return {
    title: t('title'),
    description: t('description'),
    robots: NOINDEX_ROBOTS,
  };
}

export default async function Page() {
  const locale = (await getLocale()) as LanguageCode;

  return (
    <PageLayout route="search" role="main" width="standard">
      <ContentPoolsBoundary
        lang={locale}
        types={['top-searches', 'loading-messages']}
      >
        <SearchPage />
      </ContentPoolsBoundary>
    </PageLayout>
  );
}
