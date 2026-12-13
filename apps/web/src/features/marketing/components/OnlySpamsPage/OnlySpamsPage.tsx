'use client';

import { Button } from '@maw/ui-lib';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { emit } from '@/platform/events/event-bus';
import type { EmailSample, Testimonial } from '../../types';
import { EmailSampleCarousel } from './EmailSampleCarousel';
import { ParallaxDecorationBlocks } from './ParallaxDecorationBlocks';
import { TestimonialCarousel } from './TestimonialCarousel';

export interface OnlySpamsPageProps {
  testimonials: Testimonial[];
  samples: EmailSample[];
}

export function OnlySpamsPage({ testimonials, samples }: OnlySpamsPageProps) {
  const t = useTranslations();

  const handleSubscribe = () => {
    emit('ui:newsletter-modal:show');
  };

  return (
    <div
      className="flex flex-col gap-16 py-10 relative overflow-hidden"
      data-track-section="marketing:only-spams"
    >
      <ParallaxDecorationBlocks />

      <div className="max-w-3xl text-center mx-auto relative z-10 px-gutter">
        <div className="flex justify-center mb-8">
          <Image
            src="/assets/images/only-spams.svg"
            alt={t('marketing.onlySpams.title')}
            width={600}
            height={168}
            priority
            className="w-full max-w-lg h-auto"
          />
        </div>
        <p className="text-xl text-muted-foreground leading-relaxed">
          {t('marketing.onlySpams.description')}
        </p>
      </div>

      <div className="w-full relative z-10 flex flex-col gap-12 md:gap-15 mb-6">
        <h3 className="text-xl md:text-3xl font-bold text-center px-gutter">
          {t('marketing.onlySpams.samples.title')}
        </h3>
        <EmailSampleCarousel items={samples} />
      </div>

      <div className="w-full relative z-10 flex flex-col gap-12 md:gap-15">
        <h3 className="text-xl md:text-3xl font-bold text-center px-gutter">
          {t('marketing.onlySpams.testimonials.title')}
        </h3>
        <TestimonialCarousel items={testimonials} />
      </div>

      <div className="flex justify-center mt-4 md:mt-8 relative z-10">
        <Button
          size="lg"
          className="px-12 py-8 text-xl font-bold"
          data-track="only-spams:subscribe"
          onClick={handleSubscribe}
        >
          {t('marketing.onlySpams.subscribe')}
        </Button>
      </div>
    </div>
  );
}
