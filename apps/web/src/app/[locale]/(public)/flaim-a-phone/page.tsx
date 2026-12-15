import type { LanguageCode } from '@maw/content-sdk';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/PageHeader';
import { FlaimSurveyPage } from '@/features/marketing/components';
import { ContentPoolsBoundary } from '@/platform/content-pools/server';
import { WebPageStructuredData } from '@/platform/seo';
import { PageLayout } from '../_components/PageLayout';

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: NextPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'metadata.wanPhone' });

  return {
    title: t('title'),
    description: t('description'),
  };
}

export default async function Page() {
  const t = await getTranslations();
  const locale = (await getLocale()) as LanguageCode;

  return (
    <PageLayout
      route="flaim-a-phone"
      role="main"
      width="standard"
      verticalAlign="center"
    >
      <WebPageStructuredData
        locale={locale as AppLocale}
        path="flaim-a-phone"
        namespace="metadata.wanPhone"
      />
      <PageHeader
        title={t('marketing.wanPhone.title')}
        share="marketing:survey"
      />
      <ContentPoolsBoundary lang={locale} types={['survey']}>
        <FlaimSurveyPage
          className="my-5 w-full"
          settings={{ timeLimitInSeconds: 8 }}
        />
      </ContentPoolsBoundary>
    </PageLayout>
  );
}
