import type { ArticleListItem } from '@maw/content-sdk';
import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ArticlesPage } from './ArticlesPage';

jest.mock('next-intl/server', () => ({
  getTranslations: async (
    namespace: string | { namespace?: string } | undefined,
  ) => {
    const prefix =
      typeof namespace === 'string' ? namespace : namespace?.namespace;

    return (key: string, values?: Record<string, unknown>) =>
      values
        ? `${prefix}.${key}:${JSON.stringify(values)}`
        : `${prefix}.${key}`;
  },
  getLocale: async () => 'en',
}));

jest.mock('@/i18n/runtime/navigation', () => ({
  Link: ({
    href,
    children,
    ...rest
  }: ComponentProps<'a'> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

jest.mock('@/platform/share/components', () => ({
  ShareButton: () => null,
}));

jest.mock('@/components/PaginationControls', () => ({
  PaginationControls: ({
    currentPage,
    pageCount,
  }: {
    currentPage: number;
    pageCount: number;
  }) => (
    <nav
      data-testid="pagination"
      data-current={currentPage}
      data-page-count={pageCount}
    />
  ),
}));

jest.mock('@/features/marketing/components', () => ({
  WanAPhoneCampaignAd: () => null,
}));

jest.mock('./LargeCoverItem', () => ({
  LargeCoverItem: ({ article }: { article: { slug: string } }) => (
    <div data-testid="articles-featured-cover">{article.slug}</div>
  ),
}));

jest.mock('./SmallCoverListItem', () => ({
  SmallCoverListItem: ({ article }: { article: { slug: string } }) => (
    <div data-testid="articles-list-item">{article.slug}</div>
  ),
}));

jest.mock('./TextListItem', () => ({
  TextListItem: ({ article }: { article: { slug: string } }) => (
    <div data-testid="articles-sidebar-item">{article.slug}</div>
  ),
}));

const makeArticle = (slug: string) =>
  ({
    id: slug,
    slug,
  }) as unknown as ArticleListItem;

const pageOneArticles = Array.from({ length: 12 }, (_, index) =>
  makeArticle(`article-${index + 4}`),
);
const pageTwoArticles = Array.from({ length: 3 }, (_, index) =>
  makeArticle(`article-${index + 16}`),
);
const featuredArticle = makeArticle('featured-article');
const sidebarArticles = [makeArticle('sidebar-1'), makeArticle('sidebar-2')];

const hrefForPage = (page: number) =>
  page === 1 ? '/articles' : `/articles/page/${page}`;

describe('ArticlesPage', () => {
  it('renders the featured block, archive grid, range and pagination', async () => {
    const html = renderToStaticMarkup(
      await ArticlesPage({
        articles: pageOneArticles,
        featuredArticle,
        sidebarArticles,
        currentPage: 1,
        pageCount: 2,
        total: 18,
        rangeStart: 1,
        rangeEnd: 15,
        hrefForPage,
      }),
    );

    expect(html).toContain('data-testid="articles-page"');
    expect(html).toContain('data-testid="articles-featured"');
    expect(html).toContain('data-testid="articles-featured-cover"');
    expect(html).toContain('data-testid="articles-sidebar"');
    expect(html.match(/data-testid="articles-sidebar-item"/g)).toHaveLength(2);
    expect(html).toContain('data-testid="articles-list"');
    expect(html.match(/data-testid="articles-list-item"/g)).toHaveLength(12);
    expect(html).toContain('editorial.articles.pageInfo');
    expect(html).toContain('&quot;from&quot;:1');
    expect(html).toContain('&quot;to&quot;:15');
    expect(html).toContain('data-testid="pagination"');
    expect(html).toContain('data-current="1"');
    expect(html).toContain('data-page-count="2"');
  });

  it('renders an empty state without pagination when there are no articles', async () => {
    const html = renderToStaticMarkup(
      await ArticlesPage({
        articles: [],
        sidebarArticles: [],
        currentPage: 1,
        pageCount: 1,
        total: 0,
        rangeStart: 0,
        rangeEnd: 0,
        hrefForPage,
      }),
    );

    expect(html).toContain('data-testid="articles-empty"');
    expect(html).not.toContain('data-testid="articles-featured"');
    expect(html).not.toContain('data-testid="articles-list"');
    expect(html).not.toContain('data-testid="pagination"');
  });

  it('renders later pages without the featured block', async () => {
    const html = renderToStaticMarkup(
      await ArticlesPage({
        articles: pageTwoArticles,
        sidebarArticles: [],
        currentPage: 2,
        pageCount: 2,
        total: 18,
        rangeStart: 16,
        rangeEnd: 18,
        hrefForPage,
      }),
    );

    expect(html).not.toContain('data-testid="articles-featured"');
    expect(html).toContain('&quot;from&quot;:16');
    expect(html).toContain('&quot;to&quot;:18');
    expect(html).toContain('data-current="2"');
    expect(html).toContain('data-page-count="2"');
  });
});
