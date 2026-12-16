'use client';

import type {
  ContentApiClient,
  GetSearchResultListQueryParams,
  SearchResultItem,
} from '@maw/content-sdk';
import { randomNumber } from '@maw/utils/random';
import { useInfiniteQuery } from '@tanstack/react-query';
import { PlatformSymbols } from '@/platform/di/symbols';
import { useInjection } from '@/platform/react';
import { useExperimentPreferencesStore } from '@/stores';

export const SEARCH_PAGE_SIZE = 10;

export interface SearchPageResult {
  items: SearchResultItem[];
  total: number;
  duration: number;
}

export type SearchQueryParams = Omit<
  GetSearchResultListQueryParams,
  'limit' | 'offset'
>;

export function useSearchQuery(params: SearchQueryParams) {
  const contentClient = useInjection<ContentApiClient>(
    PlatformSymbols.ContentApiClient,
  );
  const delayEnabled = useExperimentPreferencesStore(
    (state) => state.flags.searchDelay,
  );

  return useInfiniteQuery<SearchPageResult, Error>({
    queryKey: ['search', params],
    queryFn: async ({ pageParam }) => {
      const start = performance.now();
      const delaySeconds = delayEnabled ? randomNumber(1, 15) : 0;
      if (delaySeconds > 0) {
        await new Promise((resolve) =>
          setTimeout(resolve, delaySeconds * 1000),
        );
      }

      const response = await contentClient.search.query(
        {
          ...params,
          limit: SEARCH_PAGE_SIZE,
          offset: typeof pageParam === 'number' ? pageParam : 0,
        },
        // A CORS-denied 403 reaches the browser without readable response
        // headers, so the SDK can only surface it as a network error. Retrying
        // that in ky (and again in React Query) cannot succeed; a search is
        // user-triggered, so fail fast and let the visitor resubmit.
        { retry: 0 },
      );

      return {
        items: response.items,
        total: response.total,
        duration: performance.now() - start,
      };
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce(
        (count, page) => count + page.items.length,
        0,
      );

      return loaded < lastPage.total ? loaded : undefined;
    },
    enabled: !!params.q,
    retry: false,
  });
}
