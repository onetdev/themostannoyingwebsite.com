import { getArticleService } from '@/features/editorial/services';
import { getShortVideoService } from '@/features/shorts/services';
import { assertAppLocale } from '@/i18n/runtime/app-locale';
import { getDependencyContainer } from '@/platform/di';
import { buildBlog, getSeoContext, JsonLd } from '@/platform/seo';
import { HomePage } from './_components/HomePage';
import { PageLayout } from './_components/PageLayout';

export { generateStaticParams } from '@/i18n/runtime/routing';

export const revalidate = 1800;

/**
 * Maximum clips in the home shelf. The shelf is a single scrollable row, so
 * extra clips extend the scroll track instead of adding a second row.
 */
const HOME_SHORTS_LIMIT = 7;

/** Number of latest articles in the home "Contentmaxxing" carousel. */
const HOME_ARTICLE_LIMIT = 5;

export default async function Page({ params }: NextPageProps) {
  const { locale } = await params;
  const appLocale = assertAppLocale(locale);
  const container = getDependencyContainer();
  const articleService = getArticleService(container);
  const shortVideoService = getShortVideoService(container);

  const [articleResponse, featuredShorts, latestShorts] = await Promise.all([
    articleService.list({
      is_featured: false,
      lang: appLocale,
      limit: HOME_ARTICLE_LIMIT,
    }),
    shortVideoService.list({
      is_featured: true,
      lang: appLocale,
      limit: HOME_SHORTS_LIMIT,
      order: 'desc',
    }),
    shortVideoService.list({
      lang: appLocale,
      limit: HOME_SHORTS_LIMIT,
      order: 'desc',
    }),
  ]);

  const articleList = articleResponse.items;
  // Featured clips lead the shelf; latest clips fill any remaining slots.
  const shorts = [
    ...new Map(
      [...featuredShorts.items, ...latestShorts.items].map((short) => [
        short.id,
        short,
      ]),
    ).values(),
  ].slice(0, HOME_SHORTS_LIMIT);

  const seoContext = await getSeoContext(appLocale);
  const blogSchema = buildBlog({
    ...seoContext,
    name: seoContext.siteName,
    description: seoContext.description,
    posts: articleList.map((article) => ({
      path: `articles/${article.slug}`,
      headline: article.title,
      description: article.summary,
      datePublished: article.published_at,
    })),
  });

  return (
    <PageLayout
      route="home"
      className="grid grid-cols-1 gap-x-5 lg:grid-cols-4"
      autoPadding={false}
      role="main"
    >
      <JsonLd data={blogSchema} />
      <HomePage articleList={articleList} shorts={shorts} />
    </PageLayout>
  );
}
