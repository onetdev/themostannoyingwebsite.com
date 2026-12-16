import { useTranslations } from 'next-intl';

import { PageHeader } from '@/components/PageHeader';
import { PageLayout } from './_components/PageLayout';

export const generateMetadata = () => {
  return {
    title: '404',
  };
};

export default function NotFoundPage() {
  const t = useTranslations();
  return (
    <PageLayout role="main" width="reading">
      <PageHeader
        title={t('common.messages.errors.e404title')}
        description={t('common.messages.errors.e404description')}
      />
    </PageLayout>
  );
}
