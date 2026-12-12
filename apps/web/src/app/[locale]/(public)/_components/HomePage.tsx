import type {
  Article,
  ArticleListItem,
  ShortVideoListItem,
} from '@maw/content-sdk';
import { getTranslations } from 'next-intl/server';
import { ArticleCarousel } from '@/features/content/components';
import {
  ExperienceDistrict,
  ExperimentWall,
  LandingHero,
  LandingOutro,
} from '@/features/landing';
import { HomeShorts } from './HomeShorts';

type HomePageProps = {
  articleList: (Article | ArticleListItem)[];
  shorts: ShortVideoListItem[];
};

export async function HomePage({ articleList, shorts }: HomePageProps) {
  const t = await getTranslations();

  return (
    <>
      <LandingHero />
      <ExperimentWall />
      <ExperienceDistrict />

      <section
        className="border-border col-span-1 border-b py-8 lg:col-span-4 lg:py-10"
        data-testid="small-cover-article-list"
        data-track-section="content:home:more"
      >
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-[0.3em] uppercase">
            {t('landing.content.eyebrow')}
          </p>
          <h2 className="text-3xl font-black tracking-tight sm:text-4xl">
            {t('landing.content.title')}
          </h2>
          <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed md:text-base">
            {t('landing.content.description')}
          </p>
        </div>
        <div className="mt-6">
          <ArticleCarousel
            articles={articleList}
            ctaLabel={t('content.article.viewAllArticles')}
            ctaTrack="content:home:more:view-all"
          />
        </div>
      </section>

      <HomeShorts shorts={shorts} />
      <LandingOutro />
    </>
  );
}
