import 'server-only';

import {
  CONTENT_CACHE_TAGS,
  type ContentApiClient,
  ContentApiNotFoundError,
  type Page,
} from '@maw/content-sdk';
import { cache } from 'react';
import { getServerContentApiClient } from '@/platform/di/server';

/** Content API page slugs rendered as localized long-form documents. */
export const CONTENT_PAGE_SLUGS = {
  about: 'about',
  privacyPolicy: 'privacy-policy',
  termsOfUse: 'terms-of-use',
} as const;

export type ContentPageSlug =
  (typeof CONTENT_PAGE_SLUGS)[keyof typeof CONTENT_PAGE_SLUGS];

/**
 * Loads a localized document page from the Content API pages endpoint.
 *
 * A genuine 404 (the page group no longer exists, or the API has no page for
 * this locale) resolves to `undefined` so the route can render its own 404.
 * Network and server failures are rethrown so the route error boundary renders
 * a retry instead of a misleading "page not found".
 */
export async function fetchContentPage(
  client: ContentApiClient,
  slug: ContentPageSlug,
  locale: AppLocale,
): Promise<Page | undefined> {
  try {
    return await client.pages.getBySlug(
      slug,
      { lang: locale },
      {
        next: {
          revalidate: 1800,
          tags: [CONTENT_CACHE_TAGS.pages],
        },
      },
    );
  } catch (error) {
    if (error instanceof ContentApiNotFoundError) {
      return undefined;
    }

    throw error;
  }
}

/**
 * Request-scoped loader shared by document page renders.
 *
 * Wrapped in React `cache()` so a single render does not fetch the same page
 * twice, and so future consumers (for example `generateMetadata`) share the
 * request.
 */
export const loadContentPage = cache(
  (slug: ContentPageSlug, locale: AppLocale) =>
    fetchContentPage(getServerContentApiClient(), slug, locale),
);
