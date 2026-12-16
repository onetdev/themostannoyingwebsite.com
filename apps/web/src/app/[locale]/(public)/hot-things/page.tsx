import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { HotThingsPage } from '@/features/marketing/components';
import { WebPageStructuredData } from '@/platform/seo';
import { PageLayout } from '../_components/PageLayout';

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: NextPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'metadata.hotThings' });

  return {
    title: t('title'),
    description: t('description'),
  };
}

export default async function Page() {
  const locale = (await getLocale()) as AppLocale;

  return (
    <PageLayout route="hot-things" role="main">
      <WebPageStructuredData
        locale={locale}
        path="hot-things"
        namespace="metadata.hotThings"
      />
      <HotThingsPage />
    </PageLayout>
  );
}
