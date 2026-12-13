import type { ArticleListItem } from '@maw/content-sdk';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Icon,
  PageHeadline,
} from '@maw/ui-lib';
import { getTranslations } from 'next-intl/server';
import { PaginationControls } from '@/components/PaginationControls';
import { WanAPhoneCampaignAd } from '@/features/marketing/components';
import { ShareButton } from '@/platform/share/components';
import { LargeCoverItem } from './LargeCoverItem';
import { SmallCoverListItem } from './SmallCoverListItem';
import { TextListItem } from './TextListItem';

export interface ArticlesPageProps {
  articles: ArticleListItem[];
  /** Page-one cover. Later pages never receive one. */
  featuredArticle?: ArticleListItem;
  /** Page-one sidebar. Later pages never receive any. */
  sidebarArticles: ArticleListItem[];
  currentPage: number;
  pageCount: number;
  total: number;
  /** 1-based inclusive range shown on this page, including promoted items. */
  rangeStart: number;
  rangeEnd: number;
  hrefForPage: (page: number) => string;
}

/**
 * The full article archive. The first page opens with the featured cover and a
 * short sidebar, then continues as a four-column card grid with pagination.
 */
export async function ArticlesPage({
  articles,
  featuredArticle,
  sidebarArticles,
  currentPage,
  pageCount,
  total,
  rangeStart,
  rangeEnd,
  hrefForPage,
}: ArticlesPageProps) {
  const t = await getTranslations('editorial.articles');
  const hasArticles =
    articles.length > 0 ||
    featuredArticle !== undefined ||
    sidebarArticles.length > 0;
  const showPagination = pageCount > 1;

  return (
    <div data-testid="articles-page" data-track-section="content:articles">
      <PageHeadline actions={<ShareButton section="content:articles" />}>
        {t('headline')}
      </PageHeadline>
      <p className="text-muted-foreground mb-6 max-w-3xl text-lg">
        {t('description')}
      </p>

      {featuredArticle && (
        <div
          className="mb-8 grid grid-cols-1 gap-5 lg:grid-cols-4"
          data-testid="articles-featured"
        >
          <LargeCoverItem
            className="lg:col-span-3"
            article={featuredArticle}
            data-testid="articles-featured-cover"
          />
          <aside
            className="col-span-1 flex flex-col justify-between gap-4"
            data-testid="articles-sidebar"
          >
            <ul className="flex flex-col gap-3">
              {sidebarArticles.map((article) => (
                <li
                  key={article.id}
                  className="after:border-b-border relative pb-2 after:absolute after:bottom-0 after:w-full after:border-b last:pb-0 last:after:border-0"
                >
                  <TextListItem
                    article={article}
                    data-testid="articles-sidebar-item"
                  />
                </li>
              ))}
            </ul>
            <WanAPhoneCampaignAd />
          </aside>
        </div>
      )}

      {hasArticles && (
        <>
          <p
            className="text-muted-foreground mb-4 text-sm"
            data-testid="articles-page-info"
          >
            {t('pageInfo', { from: rangeStart, to: rangeEnd, total })}
          </p>
          {articles.length > 0 && (
            <ul
              className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              data-testid="articles-list"
            >
              {articles.map((article) => (
                <li key={article.id}>
                  <SmallCoverListItem
                    article={article}
                    headingLevel={2}
                    data-testid="articles-list-item"
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {!hasArticles && (
        <Empty data-testid="articles-empty">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon icon="info" />
            </EmptyMedia>
            <EmptyTitle>{t('emptyTitle')}</EmptyTitle>
            <EmptyDescription>{t('emptyDescription')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {showPagination && (
        <PaginationControls
          currentPage={currentPage}
          pageCount={pageCount}
          hrefForPage={hrefForPage}
          label={t('pagination.navigation')}
          section="content:articles:pagination"
          className="mt-10"
        />
      )}
    </div>
  );
}
