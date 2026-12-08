'use client';

import { useEffect } from 'react';
import { captureClientException } from '@/core/observability/sentry-client';
import { ErrorFallback } from '@/core/react';

export default function BareboneErrorPage({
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
    <main className="container mx-auto px-4">
      <ErrorFallback size="lg" onRetry={reset} error={error} showHome={true} />
    </main>
  );
}
