'use client';

import type { LanguageCode } from '@maw/content-sdk';
import { useLocale } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { useSearchQuery } from '@/features/content/hooks';
import { useEvent } from '@/platform/react';
import {
  buildSearchUrl,
  EMPTY_SEARCH_STATE,
  readSearchState,
  type SearchFilter,
  type SearchState,
} from './search-url';

export function useSearch() {
  const locale = useLocale();
  const [search, setSearch] = useState<SearchState>(EMPTY_SEARCH_STATE);
  const {
    data,
    isLoading,
    isError,
    error,
    isFetched: isReady,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useSearchQuery({
    q: search.query,
    lang: locale as LanguageCode,
    type: search.type === 'all' ? undefined : search.type,
  });

  useEvent('global-search:query', (event) => {
    // A new query starts unfiltered; the URL from the form carries only `q`.
    setSearch({ query: event.query ?? '', type: 'all' });
  });

  const setType = useCallback(
    (type: SearchFilter) => {
      setSearch((current) => ({ ...current, type }));
      window.history.replaceState(
        null,
        '',
        buildSearchUrl(window.location.pathname, { query: search.query, type }),
      );
    },
    [search.query],
  );

  const onRecommendedClick = useCallback((query: string) => {
    setSearch({ query, type: 'all' });
    window.history.replaceState(
      null,
      '',
      buildSearchUrl(window.location.pathname, { query, type: 'all' }),
    );
  }, []);

  useEffect(() => {
    const applyUrl = () => setSearch(readSearchState(window.location.search));

    applyUrl();
    window.addEventListener('popstate', applyUrl);

    return () => window.removeEventListener('popstate', applyUrl);
  }, []);

  const pages = data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const total = pages[0]?.total ?? 0;
  const duration = pages[0]?.duration ?? 0;
  const hasMore = Boolean(hasNextPage);

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  return {
    query: search.query,
    type: search.type,
    setType,
    data: pages.length > 0 ? { items, total, duration } : undefined,
    isLoading,
    isError,
    error,
    isReady,
    hasMore,
    isFetchingNextPage,
    loadMore,
    onRecommendedClick,
  };
}
