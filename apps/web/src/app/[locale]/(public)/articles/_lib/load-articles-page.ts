import type { ArticleListItem } from '@maw/content-sdk';
import { cache } from 'react';
import { getArticleService } from '@/features/editorial/services';
import { getDependencyContainer } from '@/platform/di';
import {
  getArticlesPageCount,
  getArticlesPageRequest,
  partitionFirstPageItems,
} from './articles-page-layout';

export interface LoadArticlesPageInput {
  locale: AppLocale;
  page: number;
}

export interface ArticlesPageData {
  /** Regular grid items for the current page. */
  items: ArticleListItem[];
  /** Page-one cover; never present on later pages. */
  featuredArticle?: ArticleListItem;
  /** Page-one sidebar; never present on later pages. */
  sidebarArticles: ArticleListItem[];
  total: number;
  pageCount: number;
  /** Absolute list position of `items`; feeds `ItemList.startPosition`. */
  offset: number;
  /** 1-based inclusive range shown on this page, including promoted items. */
  rangeStart: number;
  rangeEnd: number;
}

/**
 * Loads one archive page plus the total needed to render pagination. Returns
 * `undefined` when the requested page is beyond the available range.
 *
 * Page 1 renders its first three items as the featured cover and sidebar; the
 * remaining items stay in the grid. They count toward the page size so later
 * pages keep the original offset and pagination.
 *
 * Wrapped in React `cache()` so `generateMetadata` and the page share a single
 * Content API request per render.
 */
export const loadArticlesPage = cache(
  async ({
    locale,
    page,
  }: LoadArticlesPageInput): Promise<ArticlesPageData | undefined> => {
    const articleService = getArticleService(getDependencyContainer());
    const { isFirstPage, offset, limit } = getArticlesPageRequest(page);
    const response = await articleService.list({
      lang: locale,
      limit,
      offset,
      order: 'desc',
    });
    const total = response.total;
    const pageCount = getArticlesPageCount(total);

    if (page > pageCount) {
      return undefined;
    }

    if (!isFirstPage) {
      return {
        items: response.items,
        sidebarArticles: [],
        total,
        pageCount,
        offset,
        rangeStart: offset + 1,
        rangeEnd: offset + response.items.length,
      };
    }

    const { featuredArticle, sidebarArticles, items } = partitionFirstPageItems(
      response.items,
    );

    return {
      items,
      ...(featuredArticle ? { featuredArticle } : {}),
      sidebarArticles,
      total,
      pageCount,
      offset: 0,
      rangeStart: 1,
      rangeEnd: response.items.length,
    };
  },
);
