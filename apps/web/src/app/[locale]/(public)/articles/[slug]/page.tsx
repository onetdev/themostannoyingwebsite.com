import { toCoverImages } from '@maw/content-sdk';
import { renderMarkdown } from '@maw/content-sdk/helpers/markdown';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { config } from '@/config';
import { getCommentService } from '@/features/comments/services';
import { ArticleItemPage } from '@/features/editorial/components';
import { getArticleService } from '@/features/editorial/services';
import { assertAppLocale } from '@/i18n/runtime/app-locale';
import { getDependencyContainer } from '@/platform/di';
import { buildArticle, buildBreadcrumbList, JsonLd } from '@/platform/seo';
import i18nConfig from '@/root/i18n.config';
import { PageLayout } from '../../_components/PageLayout';
import { buildFeaturedArticleStaticParams } from './_lib/build-featured-article-static-params';

type PageParams = {
  slug: string;
  locale: string;
};

type PageProps = NextPageProps<PageParams>;

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug, locale } = await params;
  const appLocale = assertAppLocale(locale);
  const container = getDependencyContainer();
  const articleService = getArticleService(container);
  const data = await articleService.getBySlug(slug, appLocale);

  if (!data) {
    return {};
  }

  const allTranslations = data.translations ?? [];
  const xDefaultTranslation = allTranslations.find(
    (t) => t.lang === i18nConfig.defaultLocale,
  ) ?? {
    lang: appLocale,
    slug: data.slug,
  };

  const languages = Object.fromEntries(
    allTranslations.map((t) => [t.lang, `/${t.lang}/articles/${t.slug}/`]),
  );

  const coverImages = toCoverImages(data.featured_image);

  return {
    title: data.title,
    alternates: {
      // Self-canonical per locale: the localized URL is the canonical version,
      // and `hreflang` (incl. x-default) links it to its siblings. This keeps
      // the canonical aligned with the JSON-LD `@id`/`url`, which is also the
      // localized URL.
      canonical: `/${appLocale}/articles/${data.slug}/`,
      languages: {
        ...languages,
        'x-default': `/${xDefaultTranslation.lang}/articles/${xDefaultTranslation.slug}/`,
      },
    },
    openGraph: {
      title: data.title,
      description: data.summary,
      images: coverImages?.original,
    },
  };
}

export const generateStaticParams = async () => {
  const articleService = getArticleService(getDependencyContainer());

  return buildFeaturedArticleStaticParams(i18nConfig.locales, articleService);
};

export default async function Page({ params }: PageProps) {
  const { slug, locale } = await params;
  const appLocale = assertAppLocale(locale);

  const container = getDependencyContainer();
  const articleService = getArticleService(container);
  const datum = await articleService.getBySlug(slug, appLocale);

  if (!datum) {
    return notFound();
  }

  const comments = await getCommentService(
    getDependencyContainer(),
  ).getByArticle(datum);
  const renderedContent = renderMarkdown(datum.content);
  const navigation = await getTranslations({
    locale: appLocale,
    namespace: 'common.navigation',
  });
  const coverImages = toCoverImages(datum.featured_image);
  const articlePath = `articles/${datum.slug}`;

  const articleSchema = buildArticle({
    baseUrl: config.deploymentMeta.publicUrl,
    locale: appLocale,
    path: articlePath,
    headline: datum.title,
    description: datum.summary,
    image: coverImages?.original,
    datePublished: datum.published_at,
    authorName: datum.author.name,
    authorPath: `authors/${datum.author.slug}`,
    keywords: datum.keywords,
    articleSection: datum.categories?.[0]?.label,
  });

  const breadcrumbSchema = buildBreadcrumbList(
    config.deploymentMeta.publicUrl,
    appLocale,
    [
      { name: navigation('home'), path: '' },
      { name: datum.title, path: articlePath },
    ],
  );

  return (
    <PageLayout
      route="article.single"
      role="main"
      width="fluid"
      data-testid="article-item"
    >
      <JsonLd data={[articleSchema, breadcrumbSchema]} />
      <ArticleItemPage
        article={datum}
        comments={comments}
        renderedContent={renderedContent}
      />
    </PageLayout>
  );
}
