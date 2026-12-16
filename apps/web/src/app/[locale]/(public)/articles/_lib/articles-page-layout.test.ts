import type { ArticleListItem } from '@maw/content-sdk';
import {
  getArticlesPageCount,
  getArticlesPageRequest,
  partitionFirstPageItems,
} from './articles-page-layout';

const makeArticle = (id: string, isFeatured = false) =>
  ({
    id,
    slug: id,
    is_featured: isFeatured,
  }) as ArticleListItem;

const makeArticles = (count: number, featuredIndex?: number) =>
  Array.from({ length: count }, (_, index) =>
    makeArticle(`article-${index}`, index === featuredIndex),
  );

describe('getArticlesPageRequest', () => {
  it('fetches the promoted block plus one full grid on the first page', () => {
    expect(getArticlesPageRequest(1)).toEqual({
      isFirstPage: true,
      offset: 0,
      limit: 15,
    });
  });

  it('starts later pages after the promoted block with one full grid', () => {
    expect(getArticlesPageRequest(2)).toEqual({
      isFirstPage: false,
      offset: 15,
      limit: 12,
    });
    expect(getArticlesPageRequest(3)).toEqual({
      isFirstPage: false,
      offset: 27,
      limit: 12,
    });
  });
});

describe('getArticlesPageCount', () => {
  it.each([
    [0, 1],
    [12, 1],
    [15, 1],
    [16, 2],
    [18, 2],
    [27, 2],
    [28, 3],
    [39, 3],
    [40, 4],
  ])('counts %i articles as %i pages', (total, expected) => {
    expect(getArticlesPageCount(total)).toBe(expected);
  });
});

describe('partitionFirstPageItems', () => {
  it('promotes the featured article and two other items out of the grid', () => {
    const result = partitionFirstPageItems(makeArticles(15, 2));

    expect(result.featuredArticle?.id).toBe('article-2');
    expect(result.sidebarArticles.map((item) => item.id)).toEqual([
      'article-0',
      'article-1',
    ]);
    expect(result.items).toHaveLength(12);
    expect(
      result.items.some((item) =>
        ['article-0', 'article-1', 'article-2'].includes(item.id),
      ),
    ).toBe(false);
  });

  it('falls back to the newest article when nothing is featured', () => {
    const result = partitionFirstPageItems(makeArticles(15));

    expect(result.featuredArticle?.id).toBe('article-0');
    expect(result.sidebarArticles.map((item) => item.id)).toEqual([
      'article-1',
      'article-2',
    ]);
    expect(result.items).toHaveLength(12);
  });

  it('keeps the promoted articles within the page when the page is short', () => {
    const result = partitionFirstPageItems(makeArticles(2, 1));

    expect(result.featuredArticle?.id).toBe('article-1');
    expect(result.sidebarArticles.map((item) => item.id)).toEqual([
      'article-0',
    ]);
    expect(result.items).toEqual([]);
  });

  it('handles an empty page', () => {
    expect(partitionFirstPageItems([])).toEqual({
      featuredArticle: undefined,
      sidebarArticles: [],
      items: [],
    });
  });
});
