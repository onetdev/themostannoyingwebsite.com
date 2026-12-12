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

      <div className="col-span-1 flex flex-col gap-2 py-6 lg:col-span-4">
        <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-[0.3em] uppercase">
          {t('landing.content.eyebrow')}
        </p>
        <div className="flex flex-col gap-1 md:flex-row md:items-end md:justify-between md:gap-6">
          <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
            {t('landing.content.title')}
          </h2>
          <p className="text-muted-foreground max-w-xl text-sm leading-relaxed">
            {t('landing.content.description')}
          </p>
        </div>
      </div>

      <section
        className="border-border col-span-1 border-t py-6 lg:col-span-4"
        data-testid="small-cover-article-list"
        data-track-section="content:home:more"
      >
        <ArticleCarousel
          articles={articleList}
          ctaLabel={t('content.article.viewAllArticles')}
          ctaTrack="content:home:more:view-all"
        />
      </section>

      <HomeShorts shorts={shorts} />
      <LandingOutro />
    </>
  );
}
