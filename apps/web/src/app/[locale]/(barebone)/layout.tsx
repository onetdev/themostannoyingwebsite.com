import '@/app/global.css';
import type { LanguageCode } from '@maw/content-sdk';
import { ThemeProvider } from '@wrksz/themes/next';
import { Inter } from 'next/font/google';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import type { PropsWithChildren } from 'react';
import { ClientRootProviderContainer } from '@/app/bootstrap/ClientRootProviderContainer';
import { UmamiAnalytics } from '@/core/analytics';
import { getLangDir } from '@/core/i18n/get-lang-dir';
import { routing } from '@/core/i18n/routing';
import { SiteStructuredData } from '@/core/seo';
import { getInitialThemeAttribute } from '@/core/theme';
import { prefetchContentPools } from '@/features/content/services/prefetch-content-pools';
import { getAppConfigService } from '@/services';

const config = getAppConfigService().getAll();

// We need the loader even though we are seemingly not using it directly.
const _inter = Inter({
  subsets: ['latin'],
  weight: ['200', '400', '500', '600', '700'],
});

async function LocaleBareboneRootLayout({
  children,
  params,
}: PropsWithChildren<{
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  const direction = getLangDir(locale);
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  // Global pain widgets (page title glitch, newsletter modal) read their
  // Content API content pools from the hydrated React Query cache.
  const dehydratedState = await prefetchContentPools(locale as LanguageCode, [
    'marquee-titles',
    'paged-titles',
    'newsletter',
  ]);

  return (
    <html
      lang={locale}
      dir={direction}
      data-theme={getInitialThemeAttribute(config.defaultColorScheme)}
      suppressHydrationWarning
    >
      <body>
        <SiteStructuredData locale={locale as AppLocale} />
        <NextIntlClientProvider>
          <ThemeProvider
            attribute="data-theme"
            defaultTheme={config.defaultColorScheme}
            enableColorScheme
            enableSystem
          >
            <ClientRootProviderContainer
              appConfig={config}
              dehydratedState={dehydratedState}
            >
              <UmamiAnalytics tag={config.deploymentMeta.environment} />
              {children}
            </ClientRootProviderContainer>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

export default LocaleBareboneRootLayout;
