import type { ShortVideoListItem } from '@maw/content-sdk';
import { getTranslations } from 'next-intl/server';

import { ShortCarousel } from '@/features/content/components/Shorts/ShortCarousel';
import {
  LandingSection,
  SectionHeading,
} from '@/features/landing/components/LandingSection';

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
    <LandingSection
      bordered={false}
      testId="home-shorts"
      trackSection="content:home:shorts"
    >
      <SectionHeading
        title={t('archiveTitle')}
        description={t('homeDescription')}
      />
      <div className="mt-6">
        <ShortCarousel
          shorts={shorts}
          ctaLabel={t('viewAll')}
          ctaTrack="content:home:shorts:view-all"
        />
      </div>
    </LandingSection>
  );
}
