import { renderToStaticMarkup } from 'react-dom/server';
import { MarkdownContent } from './MarkdownContent';

jest.mock('@/i18n/runtime/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href} data-next-link="true">
      {children}
    </a>
  ),
}));

describe('MarkdownContent', () => {
  it('routes internal markdown links through the localized Link component', () => {
    const html = renderToStaticMarkup(
      <MarkdownContent content="See [Settings](/settings) and [Contact](/contact#cross-promo)." />,
    );

    expect(html).toContain('href="/settings"');
    expect(html).toContain('href="/contact#cross-promo"');
    expect(html.match(/data-next-link="true"/g)).toHaveLength(2);
  });

  it('keeps external and protocol-relative links as plain anchors', () => {
    const html = renderToStaticMarkup(
      <MarkdownContent content="Visit [one.dev](https://onet.dev) or [CDN](//cdn.example.com)." />,
    );

    expect(html).toContain('href="https://onet.dev"');
    expect(html).toContain('href="//cdn.example.com"');
    expect(html).not.toContain('data-next-link');
  });

  it('renders markdown tables and headings', () => {
    const html = renderToStaticMarkup(
      <MarkdownContent
        content={'## Heading\n\n| A | B |\n| - | - |\n| 1 | 2 |'}
      />,
    );

    expect(html).toContain('<h2>Heading</h2>');
    expect(html).toContain('table-container');
  });
});
