'use client';

import { FadeIn } from '@maw/ui-lib';
import { AnimatePresence } from 'motion/react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useLocaleResource } from '@/hooks';
import { Link } from '@/platform/i18n/navigation';
import { useAppConfigContext, useLogger } from '@/platform/react';
import { useExperimentPreferencesStore } from '@/stores';

export type WanAPhoneCampaignAdProps = {
  size?: number;
};

export function WanAPhoneCampaignAd({ size = 1024 }: WanAPhoneCampaignAdProps) {
  const logger = useLogger('marketing.oneByOnePromotion');
  const config = useAppConfigContext();
  const { resolve, locale } = useLocaleResource();
  const t = useTranslations();
  const enabled = useExperimentPreferencesStore(
    (state) => state.flags['promotions.oneByOne'],
  );
  const resolvedAssetUri = resolve(config.marketing.assets.wanAPhoneAd);

  if (!resolvedAssetUri) {
    logger.warn(
      `Ad asset URI cannot be resolved using "${locale}" nor default locale.`,
    );
    return null;
  }

  return (
    <AnimatePresence>
      {enabled && (
        <FadeIn className="overflow-clip" key="wan-a-phone-ad">
          <Link
            href="/flaim-a-phone"
            data-track="promotions:wan-a-phone"
            data-track-section="marketing:promotions"
            data-track-impression="promotions:wan-a-phone"
          >
            <Image
              src={resolvedAssetUri}
              width={size}
              height={size}
              alt={t('marketing.wanPhone.title')}
              className="animate-gift-callout motion-reduce:animate-none h-auto w-full object-cover"
            />
          </Link>
        </FadeIn>
      )}
    </AnimatePresence>
  );
}
