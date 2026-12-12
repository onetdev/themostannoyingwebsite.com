import type { ShortVideoListItem } from '@maw/content-sdk';
import { getTranslations } from 'next-intl/server';

import { ShortCarousel } from '@/features/content/components/Shorts/ShortCarousel';

export interface HomeShortsProps {
  shorts: ShortVideoListItem[];
}

/**
 * Home-page shorts shelf. Renders nothing when the Content API has no clips,
 * so the homepage never shows an empty section.
 */
export async function HomeShorts({ shorts }: HomeShortsProps) {
  if (shorts.length === 0) {
    return null;
  }

  const t = await getTranslations('content.shorts');

  return (
    <section
      className="col-span-1 py-8 lg:col-span-4 lg:py-10"
      data-testid="home-shorts"
      data-track-section="content:home:shorts"
    >
      <div className="flex flex-col gap-2">
        <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-[0.3em] uppercase">
          {t('homeEyebrow')}
        </p>
        <h2 className="text-3xl font-black tracking-tight sm:text-4xl">
          {t('archiveTitle')}
        </h2>
        <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed md:text-base">
          {t('archiveDescription')}
        </p>
      </div>
      <div className="mt-6">
        <ShortCarousel
          shorts={shorts}
          ctaLabel={t('viewAll')}
          ctaTrack="content:home:shorts:view-all"
        />
      </div>
    </section>
  );
}
