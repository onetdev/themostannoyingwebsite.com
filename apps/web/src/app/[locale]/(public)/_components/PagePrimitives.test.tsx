import { PageContainer, PageHeader } from '@maw/ui-lib';
import { renderToStaticMarkup } from 'react-dom/server';

describe('PageContainer', () => {
  it.each([
    ['narrow', 'max-w-page-narrow'],
    ['reading', 'max-w-measure'],
    ['standard', 'max-w-page-standard'],
    ['document', 'max-w-document'],
    ['wide', 'max-w-page-wide'],
    ['fluid', 'max-w-none'],
  ] as const)('applies the %s width token', (width, expectedClass) => {
    const html = renderToStaticMarkup(
      <PageContainer width={width}>
        <p>Body copy</p>
      </PageContainer>,
    );

    expect(html).toContain(`data-page-container="${width}"`);
    expect(html).toContain(expectedClass);
    expect(html).toContain('mx-auto');
    expect(html).toContain('py-6');
  });

  it('can omit vertical padding when a parent owns positioning', () => {
    const html = renderToStaticMarkup(
      <PageContainer width="narrow" padded={false}>
        <p>Body copy</p>
      </PageContainer>,
    );

    expect(html).not.toContain('py-6');
  });
});

describe('PageHeader', () => {
  it('renders the title, description, and actions as one shared block', () => {
    const html = renderToStaticMarkup(
      <PageHeader
        title="Title"
        description="Description"
        actions={<button type="button">Share</button>}
      />,
    );

    expect(html).toContain('data-page-header');
    expect(html).toContain('mb-8');
    expect(html).toContain('<h1');
    expect(html).toContain('Title');
    expect(html).toContain('Description');
    expect(html).toContain('Share');
  });

  it('centers the description when requested', () => {
    const html = renderToStaticMarkup(
      <PageHeader title="Title" description="Description" align="center" />,
    );

    expect(html).toContain('text-center');
    expect(html).toContain('mx-auto');
  });
});
