/**
 * @jest-environment jsdom
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { PageLayout } from './PageLayout';

jest.mock('./AppHeader', () => ({ AppHeader: () => null }));
jest.mock('./AppFooter', () => ({ AppFooter: () => null }));
jest.mock('@/platform/events/react/ReportRouteVisit', () => ({
  ReportRouteVisit: () => null,
}));

describe('PageLayout', () => {
  it('publishes the route alias for telemetry envelopes', () => {
    const html = renderToStaticMarkup(
      <PageLayout route="home">
        <p>Body copy</p>
      </PageLayout>,
    );

    expect(html).toContain('data-route-alias="home"');
  });

  it('centers a semantic width container when width is provided', () => {
    const html = renderToStaticMarkup(
      <PageLayout route="search" width="standard">
        <p>Body copy</p>
      </PageLayout>,
    );

    expect(html).toContain('data-page-container="standard"');
    expect(html).toContain('max-w-page-standard');
    expect(html).toContain('mx-auto');
  });

  it('centers short content vertically without fixed page padding', () => {
    const html = renderToStaticMarkup(
      <PageLayout
        route="user.login"
        role="main"
        width="narrow"
        verticalAlign="center"
      >
        <p>Body copy</p>
      </PageLayout>,
    );

    expect(html).toContain('flex flex-col');
    expect(html).toContain('data-page-container="narrow"');
    expect(html).toContain('my-auto py-8');
    expect(html).not.toContain('py-6 md:py-8');
  });

  it('leaves free-form pages without a width container', () => {
    const html = renderToStaticMarkup(
      <PageLayout route="home">
        <p>Body copy</p>
      </PageLayout>,
    );

    expect(html).not.toContain('data-page-container');
  });

  it('omits the alias when the page does not declare a route', () => {
    const html = renderToStaticMarkup(
      <PageLayout>
        <p>Body copy</p>
      </PageLayout>,
    );

    expect(html).not.toContain('data-route-alias');
  });
});
