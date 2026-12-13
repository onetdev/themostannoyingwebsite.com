import type { GetSearchResultListQueryParams } from '@maw/content-sdk';

export type SearchFilter =
  | 'all'
  | NonNullable<GetSearchResultListQueryParams['type']>;

export const SEARCH_FILTERS: readonly SearchFilter[] = [
  'all',
  'article',
  'short-video',
  'page',
];

export interface SearchState {
  query: string;
  type: SearchFilter;
}

export const EMPTY_SEARCH_STATE: SearchState = {
  query: '',
  type: 'all',
};

export const isSearchFilter = (value: unknown): value is SearchFilter =>
  typeof value === 'string' &&
  (SEARCH_FILTERS as readonly string[]).includes(value);

/**
 * Maps the pre-rename `type=short` search links to the API's `short-video`
 * discriminator so bookmarks and shared URLs keep working.
 */
const normalizeSearchFilter = (value: unknown): SearchFilter => {
  if (value === 'short') {
    return 'short-video';
  }

  return isSearchFilter(value) ? value : 'all';
};

/**
 * Parses canonical search state from a location search string (`?q=&type=`).
 * Query parameters are the only supported form; the `#query=` fragment was
 * produced by the retired fake search and is deliberately ignored.
 */
export const readSearchState = (search: string): SearchState => {
  const params = new URLSearchParams(search);

  return {
    query: params.get('q') ?? '',
    type: normalizeSearchFilter(params.get('type')),
  };
};

/** Builds a pathname plus query string for the given search state. */
export const buildSearchUrl = (
  pathname: string,
  { query, type }: SearchState,
): string => {
  const params = new URLSearchParams();

  if (query) {
    params.set('q', query);
  }

  if (type !== 'all') {
    params.set('type', type);
  }

  const search = params.toString();

  return `${pathname}${search ? `?${search}` : ''}`;
};
