import type { ArticleListItem } from '@maw/content-sdk';
import { articlesPagination } from './articles-pagination';

/**
 * The first archive page is a landing surface: one featured cover plus a short
 * sidebar before the regular card grid. They count toward the first page, while
 * every page's grid keeps a full 3×3 block on desktop.
 */
export const GRID_PAGE_SIZE = articlesPagination.pageSize;
export const PROMOTED_COUNT = 3;
const FIRST_PAGE_SIZE = GRID_PAGE_SIZE + PROMOTED_COUNT;

export interface ArticlesPageRequest {
  isFirstPage: boolean;
  offset: number;
  limit: number;
}

/**
 * Page 1 fetches the promoted block plus one full grid. Later pages each fetch
 * one full grid, starting after the promoted items.
 */
export function getArticlesPageRequest(page: number): ArticlesPageRequest {
  const isFirstPage = page === 1;

  return {
    isFirstPage,
    offset: isFirstPage ? 0 : FIRST_PAGE_SIZE + (page - 2) * GRID_PAGE_SIZE,
    limit: isFirstPage ? FIRST_PAGE_SIZE : GRID_PAGE_SIZE,
  };
}

/**
 * Page 1 has `grid + promoted` slots; every later page has `grid`.
 */
export function getArticlesPageCount(total: number): number {
  if (total <= FIRST_PAGE_SIZE) {
    return 1;
  }

  return 1 + Math.ceil((total - FIRST_PAGE_SIZE) / GRID_PAGE_SIZE);
}

export interface FirstPagePartition {
  featuredArticle?: ArticleListItem;
  sidebarArticles: ArticleListItem[];
  items: ArticleListItem[];
}

/**
 * Picks the cover from the page's own items so the promoted articles always
 * consume three slots. If the Content API has no featured article in the
 * window, the newest article becomes the cover.
 */
export function partitionFirstPageItems(
  items: ArticleListItem[],
): FirstPagePartition {
  if (items.length === 0) {
    return {
      featuredArticle: undefined,
      sidebarArticles: [],
      items: [],
    };
  }

  const featuredIndex = items.findIndex((item) => item.is_featured);
  const coverIndex = Math.max(featuredIndex, 0);
  const featuredArticle = items[coverIndex];
  const promotedIds = new Set([featuredArticle.id]);
  const sidebarArticles: ArticleListItem[] = [];

  for (const item of items) {
    if (sidebarArticles.length >= PROMOTED_COUNT - 1) {
      break;
    }

    if (!promotedIds.has(item.id)) {
      sidebarArticles.push(item);
      promotedIds.add(item.id);
    }
  }

  return {
    featuredArticle,
    sidebarArticles,
    items: items
      .filter((item) => !promotedIds.has(item.id))
      .slice(0, GRID_PAGE_SIZE),
  };
}
