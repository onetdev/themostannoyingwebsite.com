import type { Article, ArticleListItem } from '@maw/content-sdk';
import { getTranslations } from 'next-intl/server';
import { ArticleCarousel } from '@/features/content/components/ArticleCarousel';
import {
  LandingSection,
  SectionHeading,
} from '@/features/landing/components/LandingSection';

export interface HomeArticlesProps {
  articles: (Article | ArticleListItem)[];
}

/**
 * Home "Contentmaxxing" shelf. Mirrors `HomeShorts`: renders nothing when there
 * is no content so the page never shows an empty section.
 */
export async function HomeArticles({ articles }: HomeArticlesProps) {
  if (articles.length === 0) {
    return null;
  }

  const t = await getTranslations();

  return (
    <LandingSection testId="home-articles" trackSection="content:home:more">
      <SectionHeading
        title={t('landing.content.title')}
        description={t('landing.content.description')}
      />
      <div className="mt-6">
        <ArticleCarousel
          articles={articles}
          ctaLabel={t('content.article.viewAllArticles')}
          ctaTrack="content:home:more:view-all"
        />
      </div>
    </LandingSection>
  );
}
