import type { Author } from '@maw/content-sdk';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthorPage } from './AuthorPage';

jest.mock('next-intl/server', () => ({
  getTranslations: async (namespace: string) => (key: string) =>
    `${namespace}.${key}`,
}));

jest.mock('@/platform/share/components', () => ({
  ShareButton: () => null,
}));

jest.mock('@/i18n/runtime/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

jest.mock('@/features/shorts/components', () => ({
  ShortCarousel: () => null,
}));

jest.mock('./SmallCoverListItem', () => ({
  SmallCoverListItem: () => null,
}));

const author = {
  id: 'f39ac8ef-e478-532f-99ab-33a1ae48c97a',
  slug: 'chaos-gremlin',
  name: 'Bao Nguyen',
  persona: 'The Chaos Gremlin',
  about: 'Treats the internet as a toybox.',
  avatar: {
    url: 'https://media.example.com/assets/authors/author-chaos-gremlin/512x512.webp',
    width: 512,
    height: 512,
    variants: {
      sm: {
        url: 'https://media.example.com/assets/authors/author-chaos-gremlin/128x128.webp',
        width: 128,
        height: 128,
        format: 'webp',
        default: false,
      },
      lg: {
        url: 'https://media.example.com/assets/authors/author-chaos-gremlin/512x512.webp',
        width: 512,
        height: 512,
        format: 'webp',
        default: true,
      },
    },
  },
} as Author;

const renderPage = async (value: Author) =>
  renderToStaticMarkup(
    await AuthorPage({ author: value, articles: [], shorts: [] }),
  );

const getBackground = (html: string) =>
  html.match(/background-image:([^";]*)/)?.[1];

describe('AuthorPage', () => {
  it('renders the profile avatar with both variants', async () => {
    const html = await renderPage(author);

    expect(html).toContain('data-testid="author-avatar"');
    expect(html).toContain('512x512.webp');
    expect(html).toContain('128x128.webp 128w');
    expect(html).toContain('512x512.webp 512w');
    expect(html).toContain('alt=""');
  });

  it('falls back to a generated initials avatar when the author has no image', async () => {
    const html = await renderPage({ ...author, avatar: null });

    expect(html).toContain('data-testid="author-avatar"');
    expect(html).toContain('data-slot="no-image-avatar"');
    expect(html).toContain('BN');
    expect(getBackground(html)).toContain('linear-gradient');
    expect(html).not.toContain('<img');
  });

  it('generates the same fallback artwork for the same seed', async () => {
    const first = getBackground(await renderPage({ ...author, avatar: null }));
    const second = getBackground(await renderPage({ ...author, avatar: null }));

    expect(first).toBeDefined();
    expect(second).toBe(first);
  });

  it('generates different fallback artwork for a different seed', async () => {
    const first = getBackground(await renderPage({ ...author, avatar: null }));
    const second = getBackground(
      await renderPage({ ...author, avatar: null, slug: 'another-author' }),
    );

    expect(first).not.toBe(second);
  });

  it('keeps the persona and biography', async () => {
    const html = await renderPage(author);

    expect(html).toContain('Bao Nguyen');
    expect(html).toContain('The Chaos Gremlin');
    expect(html).toContain('Treats the internet as a toybox.');
  });
});
