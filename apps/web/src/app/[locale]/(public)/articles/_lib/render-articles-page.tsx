import { notFound } from 'next/navigation';
import { ArticlesPage } from '@/features/editorial/components';
import { JsonLd } from '@/platform/seo';
import { PageLayout } from '../../_components/PageLayout';
import { articlesPagination } from './articles-pagination';
import { buildArticlesJsonLd } from './build-articles-json-ld';
import { loadArticlesPage } from './load-articles-page';

export interface RenderArticlesPageInput {
  locale: AppLocale;
  page: number;
}

/**
 * Shared server renderer for the archive's page-1 route and its paginated
 * sibling. Keeping the layout, structured data and data loading here means the
 * two entry points cannot drift apart.
 */
export async function renderArticlesPage({
  locale,
  page,
}: RenderArticlesPageInput) {
  const data = await loadArticlesPage({ locale, page });

  if (!data) {
    return notFound();
  }

  const pageArticles = data.featuredArticle
    ? [data.featuredArticle, ...data.sidebarArticles, ...data.items]
    : data.items;

  const jsonLd = await buildArticlesJsonLd({
    locale,
    page,
    articles: pageArticles,
    offset: data.offset,
  });

  return (
    <PageLayout route="articles" role="main" width="fluid">
      <JsonLd data={jsonLd} />
      <ArticlesPage
        articles={data.items}
        featuredArticle={data.featuredArticle}
        sidebarArticles={data.sidebarArticles}
        currentPage={page}
        pageCount={data.pageCount}
        total={data.total}
        rangeStart={data.rangeStart}
        rangeEnd={data.rangeEnd}
        hrefForPage={articlesPagination.getPath}
      />
    </PageLayout>
  );
}
