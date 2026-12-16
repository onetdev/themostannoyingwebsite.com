import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PasswordReminderPage } from '@/features/auth/components';
import { NOINDEX_ROBOTS } from '@/platform/seo/robots';
import { PageLayout } from '../../_components/PageLayout';

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: NextPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: 'metadata.userPasswordReminder',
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
      route="user.password-reminder"
      navigationHighlightRoute="user.login"
      width="narrow"
      verticalAlign="center"
      role="main"
    >
      <PasswordReminderPage />
    </PageLayout>
  );
}
