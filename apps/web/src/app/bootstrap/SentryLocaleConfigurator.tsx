'use client';

import { useLocale } from 'next-intl';
import { useEffect } from 'react';
import { setClientTag } from '@/platform/observability/sentry-client';

/**
 * A client component that configures the locale in Sentry for client-side reports.
 * This should be placed inside a NextIntlClientProvider to have access to the locale.
 */
export function SentryLocaleConfigurator() {
  const locale = useLocale();

  useEffect(() => {
    setClientTag('locale', locale);
  }, [locale]);

  return null;
}
