import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SignupPage } from '@/features/auth/components';
import { NOINDEX_ROBOTS } from '@/platform/seo/robots';
import { PageLayout } from '../../_components/PageLayout';

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: NextPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: 'metadata.userSignup',
  });

  return {
    title: t('title'),
    description: t('description'),
    robots: NOINDEX_ROBOTS,
  };
}

export default function Page() {
  return (
    <PageLayout
      route="user.signup"
      navigationHighlightRoute="user.login"
      width="standard"
      verticalAlign="center"
      role="main"
    >
      <SignupPage />
    </PageLayout>
  );
}
