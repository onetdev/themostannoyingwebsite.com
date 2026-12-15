import type { LanguageCode } from '@maw/content-sdk';
import { Separator } from '@maw/ui-lib';
import { getLocale, getTranslations } from 'next-intl/server';
import { getAppConfigService } from '@/config/get-app-config-service';
import { getServerContentApiClient } from '@/platform/di/server';
import { Link } from '@/platform/react';
import { getCurrencyRates } from '../../services/get-currency-rates';
import { getDonationSummary } from '../../services/get-donation-summary';
import { DONATION_BASE_CURRENCY } from '../../types';
import { BeforeAfterSlider } from './BeforeAfterSlider';
import { DonationCounter } from './DonationCounter';
import { DonationFaq } from './DonationFaq';
import { DonationHero } from './DonationHero';
import { ImpactStats } from './ImpactStats';
import { SupportOptions } from './SupportOptions';

export async function DonationPage() {
  const { donation } = getAppConfigService().getAll();
  const locale = (await getLocale()) as LanguageCode;
  const t = await getTranslations();
  const contentClient = getServerContentApiClient();
  const [donationSummary, currencyRates] = await Promise.all([
    getDonationSummary(contentClient, locale),
    getCurrencyRates(contentClient),
  ]);
  const balance = donationSummary?.totals.balance ?? {
    value: 0,
    currency: currencyRates?.base ?? DONATION_BASE_CURRENCY,
  };

  const tRich = (key: AppTranslationKey) =>
    t.rich(key, {
      br: () => <br />,
    });

  return (
    <div
      className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-y-12"
      data-track-section="funding:donation"
    >
      <div className="flex flex-col gap-6">
        <section className="flex flex-col items-start gap-4 text-left">
          <p className="text-muted-foreground text-sm font-semibold tracking-[0.2em] uppercase">
            {t('donation.balanceEyebrow')}
          </p>
          <DonationCounter
            balance={balance}
            size="hero"
            data-testid="donation-balance"
          />
        </section>

        <DonationHero summary={donationSummary} />
      </div>

      <Separator className="flex w-full flex-col lg:hidden" />

      <SupportOptions
        donation={donation}
        tiers={donationSummary?.tiers ?? []}
        rates={currencyRates?.rates}
        baseCurrency={currencyRates?.base ?? DONATION_BASE_CURRENCY}
        locale={locale}
      />

      <Separator className="md:flex w-full flex-col lg:col-span-2" />

      <section className="flex w-full flex-col gap-4">
        <h2>{t('donation.beforeAfter.heading')}</h2>
        <BeforeAfterSlider
          beforeSrc={donation.assets.beforeImage}
          afterSrc={donation.assets.afterImage}
          beforeLabel={t('donation.beforeAfter.before')}
          afterLabel={t('donation.beforeAfter.after')}
          sliderLabel={t('donation.beforeAfter.sliderLabel')}
          data-testid="before-after-slider"
        />
        <p className="text-muted-foreground text-center text-sm">
          {t('donation.beforeAfter.caption')}
        </p>
      </section>

      <DonationFaq className="w-full" />

      {donationSummary && (
        <ImpactStats summary={donationSummary} className="lg:col-span-2" />
      )}

      <div className="border-border lg:col-span-2 rounded-lg border p-4">
        <p className="text-muted-foreground text-sm leading-relaxed">
          {t.rich('donation.crossPromo', {
            linkTag: (chunks) => (
              <Link
                hrefFor={{ raw: '/contact#cross-promo' }}
                className="text-primary font-medium hover:underline"
              >
                {chunks}
              </Link>
            ),
          })}
        </p>
      </div>

      <section className="lg:col-span-2">
        <h2 className="text-base font-semibold">{t('donation.disclaimer')}</h2>
        <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
          {tRich('donation.disclaimerDetails')}
        </p>
      </section>
    </div>
  );
}
