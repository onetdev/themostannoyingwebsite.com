'use client';

import type { Article, ArticleListItem } from '@maw/content-sdk';
import { Icon } from '@maw/ui-lib';
import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { Link } from '@/platform/i18n/navigation';
import { ShelfArrows } from './ShelfArrows';
import { SmallCoverListItem } from './SmallCoverListItem';
import { useShelfScroll } from './useShelfScroll';

export interface ArticleCarouselProps {
  articles: (Article | ArticleListItem)[];
  /** Label for the trailing "view all" tile. */
  ctaLabel: string;
  /** Telemetry event name for the trailing tile. */
  ctaTrack: string;
}

const ITEM_WIDTH = 'w-64 sm:w-72';

/**
 * Single-row, horizontally scrollable shelf of articles with a trailing tile
 * that links to the archive. Shares its scroll behaviour with the shorts shelf.
 */
export function ArticleCarousel({
  articles,
  ctaLabel,
  ctaTrack,
}: ArticleCarouselProps) {
  const t = useTranslations('content.articles');
  const { trackRef, canScrollBack, canScrollForward, scroll } =
    useShelfScroll();

  if (articles.length === 0) {
    return null;
  }

  return (
    <div className="relative" data-testid="article-carousel">
      <ul
        ref={trackRef}
        className="no-scrollbar scroll-fade-x flex w-full snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [--scroll-fade-size:4rem]"
      >
        {articles.map((article) => (
          <li
            key={article.id}
            className={cn('shrink-0 snap-start', ITEM_WIDTH)}
            data-testid="article-carousel-item"
          >
            <SmallCoverListItem
              article={article}
              headingLevel={2}
              data-testid="small-cover-article-item"
            />
          </li>
        ))}
        <li className={cn('shrink-0 snap-start', ITEM_WIDTH)}>
          <Link
            href="/articles"
            prefetch={false}
            className="flex h-full min-h-64 flex-col items-center justify-center gap-3 rounded-sm border border-dashed border-border bg-muted/40 p-6 text-center transition-colors hover:border-primary/60 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            data-testid="articles-archive-link"
            data-track={ctaTrack}
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-background text-foreground shadow-sm">
              <Icon icon="tags" className="size-5" aria-hidden />
            </span>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-balance">
              {ctaLabel}
              <Icon
                icon="chevronRight"
                className="size-4 text-muted-foreground rtl:rotate-180"
                aria-hidden
              />
            </span>
          </Link>
        </li>
      </ul>

      <ShelfArrows
        canScrollBack={canScrollBack}
        canScrollForward={canScrollForward}
        onScroll={scroll}
        previousLabel={t('carousel.previous')}
        nextLabel={t('carousel.next')}
      />
    </div>
  );
}
