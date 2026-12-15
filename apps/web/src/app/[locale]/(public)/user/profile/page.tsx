import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { MyProfilePage } from '@/features/auth/components';
import { NOINDEX_ROBOTS } from '@/platform/seo/robots';
import { PageLayout } from '../../_components/PageLayout';

export async function generateMetadata({
  params,
}: NextPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: 'metadata.userProfile',
  });

  return {
    title: t('title'),
    description: t('description'),
    robots: NOINDEX_ROBOTS,
  };
}

export default async function Page() {
  return (
    <PageLayout
      route="user.profile"
      navigationHighlightRoute="user.login"
      width="narrow"
      verticalAlign="center"
      role="main"
    >
      <MyProfilePage />
    </PageLayout>
  );
}
