import { buildSearchUrl, isSearchFilter, readSearchState } from './search-url';

describe('readSearchState', () => {
  it('reads the query and filter query parameters', () => {
    expect(readSearchState('?q=cats&type=article')).toEqual({
      query: 'cats',
      type: 'article',
    });
  });

  it('defaults to an empty, unfiltered search', () => {
    expect(readSearchState('')).toEqual({ query: '', type: 'all' });
  });

  it('decodes URL-encoded query parameters', () => {
    expect(readSearchState('?q=hello%20world%2B')).toEqual({
      query: 'hello world+',
      type: 'all',
    });
  });

  it('maps the legacy type=short filter to short-video', () => {
    expect(readSearchState('?q=cats&type=short')).toEqual({
      query: 'cats',
      type: 'short-video',
    });
  });

  it('falls back to all for unknown filters', () => {
    expect(readSearchState('?q=cats&type=banana')).toEqual({
      query: 'cats',
      type: 'all',
    });
  });
});

describe('buildSearchUrl', () => {
  it('keeps the pathname when nothing is set', () => {
    expect(buildSearchUrl('/en/search/', { query: '', type: 'all' })).toBe(
      '/en/search/',
    );
  });

  it('encodes the query', () => {
    expect(
      buildSearchUrl('/en/search/', { query: 'cats & dogs', type: 'all' }),
    ).toBe('/en/search/?q=cats+%26+dogs');
  });

  it('includes a non-default filter', () => {
    expect(
      buildSearchUrl('/en/search', { query: 'cats', type: 'short-video' }),
    ).toBe('/en/search?q=cats&type=short-video');
  });

  it('round-trips through readSearchState', () => {
    const state = { query: 'cats & dogs', type: 'page' } as const;
    const url = buildSearchUrl('/en/search/', state);

    expect(readSearchState(url.split('?')[1] ?? '')).toEqual(state);
  });
});

describe('isSearchFilter', () => {
  it('accepts known filters', () => {
    expect(isSearchFilter('short-video')).toBe(true);
    expect(isSearchFilter('all')).toBe(true);
  });

  it('rejects unknown and non-string values', () => {
    expect(isSearchFilter('short')).toBe(false);
    expect(isSearchFilter(undefined)).toBe(false);
  });
});
