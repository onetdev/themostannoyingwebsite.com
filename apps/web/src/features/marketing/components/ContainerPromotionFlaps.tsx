'use client';

import { FadeIn } from '@maw/ui-lib';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Link } from '@/platform/i18n/navigation';
import { useAppConfigContext } from '@/platform/react';

export function ContainerPromotionFlaps() {
  const config = useAppConfigContext();
  const t = useTranslations();

  return (
    <FadeIn className="sticky top-0 hidden w-full justify-center md:flex">
      <div className="absolute max-h-screen overflow-hidden">
        <Link
          href="/dilf"
          passHref
          prefetch={false}
          data-track="promotions:dilf-flaps"
          data-track-section="marketing:promotions"
          data-track-impression="promotions:dilf-flaps"
        >
          <Image
            className="object-cover opacity-30 mix-blend-lighten"
            src={config.marketing.assets.dilfFlapsAd}
            alt={t('marketing.dilf.title')}
            width={1900}
            height={1000}
            priority
          />
        </Link>
      </div>
    </FadeIn>
  );
}
