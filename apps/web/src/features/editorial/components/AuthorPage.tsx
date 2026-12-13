import {
  type ArticleListItem,
  type Author,
  getImageSrcSet,
  getImageVariantUrl,
  type ShortVideoListItem,
} from '@maw/content-sdk';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Icon,
  NoImageAvatar,
  PageHeadline,
} from '@maw/ui-lib';
import { getTranslations } from 'next-intl/server';
import { ShortCarousel } from '@/features/shorts/components';
import { ShareButton } from '@/platform/share/components';
import { SmallCoverListItem } from './SmallCoverListItem';

export interface AuthorPageProps {
  author: Author;
  articles: ArticleListItem[];
  shorts: ShortVideoListItem[];
}

export async function AuthorPage({
  author,
  articles,
  shorts,
}: AuthorPageProps) {
  const t = await getTranslations('editorial');
  const tShorts = await getTranslations('shorts');
  const hasArticles = articles.length > 0;
  const hasShorts = shorts.length > 0;
  const avatarSrc =
    getImageVariantUrl(author.avatar, 'lg') ?? author.avatar?.url;
  const avatarSrcSet = getImageSrcSet(author.avatar);

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-3 lg:items-start">
      <header className="lg:sticky lg:top-24 lg:col-span-1">
        <Avatar className="mb-5 size-20 md:size-24" data-testid="author-avatar">
          {avatarSrc && (
            <AvatarImage
              src={avatarSrc}
              srcSet={avatarSrcSet}
              sizes="(min-width: 768px) 96px, 80px"
              alt=""
              keepMounted
              loading="eager"
            />
          )}
          <AvatarFallback className="bg-transparent">
            <NoImageAvatar
              name={author.name}
              seed={author.slug}
              className="size-full text-2xl"
              aria-hidden="true"
            />
          </AvatarFallback>
        </Avatar>
        <PageHeadline
          className="mb-2"
          actions={<ShareButton section="content:author" />}
        >
          {author.name}
        </PageHeadline>
        <p
          className="text-muted-foreground mb-5 text-xl italic"
          data-testid="author-persona"
        >
          {author.persona}
        </p>
        <p className="leading-relaxed" data-testid="author-about">
          {author.about}
        </p>
      </header>
      <div
        className="lg:col-span-2 space-y-10"
        data-track-section="content:author"
      >
        {hasShorts && (
          <section data-testid="author-shorts">
            <h2 className="mb-5">
              {t('author.shortsTitle', { name: author.name })}
            </h2>
            <ShortCarousel
              shorts={shorts}
              compact
              ctaLabel={tShorts('browseAll')}
              ctaTrack="content:author:shorts:view-all"
            />
          </section>
        )}
        <section>
          <h2 className="mb-5">
            {t('author.articlesTitle', { name: author.name })}
          </h2>
          {hasArticles ? (
            <ul
              className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
              data-testid="author-article-list"
            >
              {articles.map((article) => (
                <li key={article.id}>
                  <SmallCoverListItem
                    article={article}
                    data-testid="author-article-item"
                  />
                </li>
              ))}
            </ul>
          ) : (
            <Empty data-testid="author-articles-empty">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Icon icon="info" />
                </EmptyMedia>
                <EmptyTitle>{t('author.emptyTitle')}</EmptyTitle>
                <EmptyDescription>
                  {t('author.emptyDescription')}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </section>
      </div>
    </div>
  );
}
