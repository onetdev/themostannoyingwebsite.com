import { PageHeadline } from '@maw/ui-lib';
import styles from '@maw/ui-lib/content.module.css';
import { cn } from 'cn';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { WebPageStructuredData } from '@/platform/seo';
import { ShareButton } from '@/platform/share/components';
import { PageLayout } from '../_components/PageLayout';
import DisableAllOnMount from './disable-all-on-mount';

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: NextPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'metadata.virgin' });

  return {
    title: t('title'),
    description: t('description'),
  };
}

async function Page() {
  const t = await getTranslations();
  const locale = (await getLocale()) as AppLocale;

  return (
    <PageLayout
      route="virgin"
      role="main"
      width="reading"
      verticalAlign="center"
    >
      <WebPageStructuredData
        locale={locale}
        path="virgin"
        namespace="metadata.virgin"
      />
      <DisableAllOnMount />
      <PageHeadline
        className="w-full"
        actions={<ShareButton section="content:virgin" />}
      >
        {t('common.app.virgin.title')}
      </PageHeadline>
      <div className={cn(styles.content, styles.contentFlush)}>
        <p>{t('common.app.virgin.description')}</p>
      </div>
    </PageLayout>
  );
}
export default Page;
