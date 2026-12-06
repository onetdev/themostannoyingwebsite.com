import {
  type ContentApiClient,
  ContentApiNetworkError,
  ContentApiNotFoundError,
  type Page,
} from '@maw/content-sdk';
import {
  CONTENT_PAGE_SLUGS,
  type ContentPageSlug,
  fetchContentPage,
} from './content-page';

const makePage = (slug: ContentPageSlug): Page =>
  ({
    id: 'page-1',
    page_group: slug,
    slug,
    lang: 'en',
    title: 'A Document',
    summary: 'A localized document.',
    content: '# A Document',
    author: 'The MAW Team',
    published_at: '2025-04-05T00:00:00Z',
    reading_time_minutes: 12,
    created_at: '2026-12-05 00:00:00',
    updated_at: '2026-12-05T00:00:00Z',
    translations: [],
  }) as unknown as Page;

describe('fetchContentPage', () => {
  it.each(Object.values(CONTENT_PAGE_SLUGS))(
    'fetches %s with the pages cache tag',
    async (slug) => {
      const page = makePage(slug);
      const getBySlug = jest.fn().mockResolvedValue(page);
      const client = { pages: { getBySlug } } as unknown as ContentApiClient;

      await expect(fetchContentPage(client, slug, 'en')).resolves.toBe(page);
      expect(getBySlug).toHaveBeenCalledWith(
        slug,
        { lang: 'en' },
        {
          next: {
            revalidate: 1800,
            tags: ['content:pages'],
          },
        },
      );
    },
  );

  it('returns undefined when the page does not exist', async () => {
    const getBySlug = jest
      .fn()
      .mockRejectedValue(new ContentApiNotFoundError('Not found'));
    const client = { pages: { getBySlug } } as unknown as ContentApiClient;

    await expect(
      fetchContentPage(client, CONTENT_PAGE_SLUGS.privacyPolicy, 'en'),
    ).resolves.toBeUndefined();
  });

  it('rethrows network and server failures', async () => {
    const failure = new ContentApiNetworkError(new Error('Network down'));
    const getBySlug = jest.fn().mockRejectedValue(failure);
    const client = { pages: { getBySlug } } as unknown as ContentApiClient;

    await expect(
      fetchContentPage(client, CONTENT_PAGE_SLUGS.termsOfUse, 'en'),
    ).rejects.toBe(failure);
  });
});
