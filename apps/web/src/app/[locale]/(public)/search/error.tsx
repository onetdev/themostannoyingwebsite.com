'use client';

import { useEffect } from 'react';
import { captureClientException } from '@/core/observability/sentry-client';
import { ErrorFallback } from '@/core/react';
import { PageLayout } from '../_components/PageLayout';

export default function SearchErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    captureClientException(error);
  }, [error]);

  return (
    <PageLayout route="search" role="main">
      <ErrorFallback size="md" onRetry={reset} error={error} showHome={true} />
    </PageLayout>
  );
}
