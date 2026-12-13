import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SpecialUnsubscriptionDeal } from '@/features/subscription/components';
import { NOINDEX_ROBOTS } from '@/platform/seo/robots';
import { PageLayout } from '../../_components/PageLayout';

export async function generateMetadata({
  params,
}: NextPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: 'metadata.planSpecialDeal',
  });

  return {
    title: t('title'),
    description: t('description'),
    robots: NOINDEX_ROBOTS,
  };
}

export default function SpecialDealPage() {
  return (
    <PageLayout
      route="plans.special-deal"
      navigationHighlightRoute="plans"
      role="main"
    >
      <SpecialUnsubscriptionDeal />
    </PageLayout>
  );
}
