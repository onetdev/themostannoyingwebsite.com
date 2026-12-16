'use client';

import { useEffect } from 'react';
import { captureClientException } from '@/platform/observability/sentry-client';
import { ErrorFallback } from '@/platform/react';
import { PageLayout } from './_components/PageLayout';

export default function ErrorPage({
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
    <PageLayout role="main" width="standard">
      <ErrorFallback size="lg" onRetry={reset} error={error} showHome={true} />
    </PageLayout>
  );
}
