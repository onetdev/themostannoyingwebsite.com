'use client';

import type { Article, ArticleListItem } from '@maw/content-sdk';
import { Icon } from '@maw/ui-lib';
import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Link } from '@/core/i18n/navigation';
import { SmallCoverListItem } from './SmallCoverListItem';

export interface ArticleCarouselProps {
  articles: (Article | ArticleListItem)[];
  /** Label for the trailing "view all" tile. */
  ctaLabel: string;
  /** Telemetry event name for the trailing tile. */
  ctaTrack: string;
}

const ITEM_WIDTH = 'w-64 sm:w-72';

const ARROW_CLASS =
  'absolute top-1/2 z-10 hidden size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border bg-background/90 text-foreground shadow-md backdrop-blur-sm transition-colors hover:bg-background sm:flex';

/**
 * Single-row, horizontally scrollable shelf of articles with a trailing tile
 * that links to the archive. Mirrors the shorts shelf on the home page.
 */
export function ArticleCarousel({
  articles,
  ctaLabel,
  ctaTrack,
}: ArticleCarouselProps) {
  const t = useTranslations('content.articles');
  const trackRef = useRef<HTMLUListElement>(null);
  const [canScrollBack, setCanScrollBack] = useState(false);
  const [canScrollForward, setCanScrollForward] = useState(false);

  useEffect(() => {
    const track = trackRef.current;

    if (!track) {
      return;
    }

    const updateScrollState = () => {
      const maxScroll = track.scrollWidth - track.clientWidth;
      const position = Math.abs(track.scrollLeft);

      setCanScrollBack(position > 1);
      setCanScrollForward(position < maxScroll - 1);
    };

    updateScrollState();
    track.addEventListener('scroll', updateScrollState, { passive: true });

    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(updateScrollState);
    observer?.observe(track);

    return () => {
      track.removeEventListener('scroll', updateScrollState);
      observer?.disconnect();
    };
  }, []);

  const scroll = (direction: -1 | 1) => {
    const track = trackRef.current;

    if (!track) {
      return;
    }

    const isRtl = getComputedStyle(track).direction === 'rtl';
    const amount = track.clientWidth * 0.8 * (isRtl ? -1 : 1);
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)')
      .matches
      ? 'auto'
      : 'smooth';

    track.scrollBy({ left: direction * amount, behavior });
  };

  if (articles.length === 0) {
    return null;
  }

  return (
    <div className="relative" data-testid="article-carousel">
      <ul
        ref={trackRef}
        className="no-scrollbar flex w-full snap-x snap-mandatory gap-4 overflow-x-auto pb-2"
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

      {canScrollBack && (
        <div
          className="from-background pointer-events-none absolute inset-y-0 start-0 z-[5] hidden w-16 bg-linear-to-r to-transparent sm:block rtl:bg-linear-to-l"
          data-testid="carousel-fade-start"
          aria-hidden="true"
        />
      )}
      {canScrollForward && (
        <div
          className="from-background pointer-events-none absolute inset-y-0 end-0 z-[5] hidden w-16 bg-linear-to-l to-transparent sm:block rtl:bg-linear-to-r"
          data-testid="carousel-fade-end"
          aria-hidden="true"
        />
      )}

      {canScrollBack && (
        <button
          type="button"
          onClick={() => scroll(-1)}
          className={cn(ARROW_CLASS, 'start-2')}
          aria-label={t('carousel.previous')}
        >
          <Icon
            icon="chevronLeft"
            className="size-4 rtl:rotate-180"
            aria-hidden
          />
        </button>
      )}
      {canScrollForward && (
        <button
          type="button"
          onClick={() => scroll(1)}
          className={cn(ARROW_CLASS, 'end-2')}
          aria-label={t('carousel.next')}
        >
          <Icon
            icon="chevronRight"
            className="size-4 rtl:rotate-180"
            aria-hidden
          />
        </button>
      )}
    </div>
  );
}
