import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { assertAppLocale } from '@/i18n/runtime/app-locale';
import { CONTENT_PAGE_SLUGS, loadContentPage } from '@/platform/content-pages';
import { WebPageStructuredData } from '@/platform/seo';
import { ShareButton } from '@/platform/share/components';
import { DocumentPage } from '../_components/DocumentPage';
import { MarkdownContent } from '../_components/MarkdownContent';
import { PageLayout } from '../_components/PageLayout';
import { TranslationDisclaimer } from '../_components/TranslationDisclaimer';

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: NextPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'metadata.about' });

  return {
    title: t('title'),
    description: t('description'),
  };
}

// About page content is served by the Content API pages endpoint.
export default async function Page({ params }: NextPageProps) {
  const { locale } = await params;
  const appLocale = assertAppLocale(locale);
  const t = await getTranslations();
  const formatter = await getFormatter();
  const page = await loadContentPage(CONTENT_PAGE_SLUGS.about, appLocale);

  if (!page) {
    notFound();
  }

  return (
    <PageLayout route="about" role="main">
      <WebPageStructuredData
        locale={appLocale}
        path="about"
        namespace="metadata.about"
        type="AboutPage"
      />
      <DocumentPage
        title={page.title}
        headerActions={<ShareButton section="content:document" />}
        meta={
          <time dateTime={page.updated_at}>
            {t('common.document.lastUpdated', {
              date: formatter.dateTime(new Date(page.updated_at), {
                dateStyle: 'long',
              }),
            })}
          </time>
        }
      >
        <TranslationDisclaimer currentLocale={appLocale} href="/about" />
        <MarkdownContent content={page.content} />
      </DocumentPage>
    </PageLayout>
  );
}
