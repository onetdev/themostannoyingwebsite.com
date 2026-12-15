import { renderToStaticMarkup } from 'react-dom/server';
import { PageHeader } from './PageHeader';

jest.mock('@/platform/share/components', () => ({
  ShareButton: ({ section }: { section: string }) => (
    <button type="button" data-share-section={section}>
      Share
    </button>
  ),
}));

describe('PageHeader', () => {
  it('renders the standard share button from a telemetry section', () => {
    const html = renderToStaticMarkup(
      <PageHeader title="Contact" share="support:contact" />,
    );

    expect(html).toContain('data-share-section="support:contact"');
    expect(html).toContain('Contact');
  });

  it('renders custom actions alongside the share button', () => {
    const html = renderToStaticMarkup(
      <PageHeader
        title="Plans"
        share="subscription:plans"
        actions={<button type="button">Extra</button>}
      />,
    );

    expect(html).toContain('Extra');
    expect(html).toContain('data-share-section="subscription:plans"');
  });

  it('renders no action wrapper without share or custom actions', () => {
    const html = renderToStaticMarkup(<PageHeader title="Settings" />);

    expect(html).toContain('Settings');
    expect(html).not.toContain('data-share-section');
  });
});
