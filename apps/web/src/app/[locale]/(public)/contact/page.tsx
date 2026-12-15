import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { ContactPage } from '@/features/support/components';
import { WebPageStructuredData } from '@/platform/seo';
import { PageLayout } from '../_components/PageLayout';

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: NextPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'metadata.contact' });

  return {
    title: t('title'),
    description: t('description'),
  };
}

export default async function Page() {
  const locale = (await getLocale()) as AppLocale;

  return (
    <PageLayout route="contact" role="main" width="standard">
      <WebPageStructuredData
        locale={locale}
        path="contact"
        namespace="metadata.contact"
        type="ContactPage"
      />
      <ContactPage />
    </PageLayout>
  );
}
