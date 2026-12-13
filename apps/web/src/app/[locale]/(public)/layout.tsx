import '@/app/global.css';
import type { LanguageCode } from '@maw/content-sdk';
import { ThemeProvider } from '@wrksz/themes/next';
import { Inter } from 'next/font/google';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { type PropsWithChildren, Suspense } from 'react';
import { ClientObserverProvider } from '@/app/bootstrap/ClientObserverProvider';
import { ClientRootProviderContainer } from '@/app/bootstrap/ClientRootProviderContainer';
import { NavigationProgress } from '@/components/NavigationProgress';
import { getAppConfigService } from '@/config/get-app-config-service';
import { prefetchContentPools } from '@/features/content/services/prefetch-content-pools';
import { BeggarBanner } from '@/features/funding/components/BeggarBanner';
import { Analytics } from '@/platform/analytics';
import { getLangDir } from '@/platform/i18n/get-lang-dir';
import { LanguageDetectorMessagesProvider } from '@/platform/i18n/LanguageDetectorMessagesProvider';
import { LANGUAGE_DETECTOR_MESSAGES } from '@/platform/i18n/language-detector-messages';
import { routing } from '@/platform/i18n/routing';
import { SiteStructuredData } from '@/platform/seo';
import { getInitialThemeAttribute } from '@/platform/theme';
import { LocaleSuggestion } from './_components/LocaleSuggestion';
import { PainDecoratorLayout } from './_components/PainDecoratorLayout';
import { PublicBackdrop } from './_components/PublicBackdrop';

const config = getAppConfigService().getAll();

// We need the loader even though we are seemingly not using it directly.
const _inter = Inter({
  subsets: ['latin'],
  weight: ['200', '400', '500', '600', '700'],
});

async function LocalePublicRootLayout({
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

  // Global pain widgets (page title glitch, newsletter modal, chat bubble)
  // read their Content API content pools from the hydrated React Query cache.
  // The language-suggestion toast copy is bundled for every locale so it can
  // render in the suggested language without an API round-trip.
  const dehydratedState = await prefetchContentPools(locale as LanguageCode, [
    'marquee-titles',
    'paged-titles',
    'newsletter',
    'chat-bubble-messages',
    'prize-wheel',
  ]);

  return (
    <html
      lang={locale}
      dir={direction}
      data-theme={getInitialThemeAttribute(config.defaultColorScheme)}
      suppressHydrationWarning
    >
      <body>
        <PublicBackdrop />
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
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
              <ClientObserverProvider />
              <LanguageDetectorMessagesProvider
                value={LANGUAGE_DETECTOR_MESSAGES}
              >
                <LocaleSuggestion />
              </LanguageDetectorMessagesProvider>
              <BeggarBanner />
              <PainDecoratorLayout className="font-primary">
                {/* Please add AppHeader in your pages to have SSG/ISR/SSG support while also being able to select the active navigation item */}
                <Analytics />
                {children}
              </PainDecoratorLayout>
            </ClientRootProviderContainer>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

export default LocalePublicRootLayout;
