/**
 * @jest-environment jsdom
 */
import { shouldTrackNavigation } from './detect';

const click = (
  target: Element,
  init: MouseEventInit = {},
  { prevented = false } = {},
): boolean => {
  let tracked = false;
  const listener = (event: MouseEvent) => {
    tracked = shouldTrackNavigation(event);
  };
  const event = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    button: 0,
    ...init,
  });

  if (prevented) {
    event.preventDefault();
  }

  document.addEventListener('click', listener, true);
  target.dispatchEvent(event);
  document.removeEventListener('click', listener, true);

  return tracked;
};

const renderAnchor = (href: string): HTMLAnchorElement => {
  const anchor = document.createElement('a');
  anchor.href = href;
  document.body.append(anchor);

  return anchor;
};

describe('shouldTrackNavigation', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    window.history.replaceState({}, '', '/');
  });

  it('tracks a plain internal link', () => {
    expect(click(renderAnchor('/en/articles'))).toBe(true);
  });

  it('tracks clicks on content nested inside the link', () => {
    const anchor = renderAnchor('/en/articles');
    const icon = document.createElement('span');
    anchor.append(icon);

    expect(click(icon)).toBe(true);
  });

  it.each([
    ['meta', { metaKey: true }],
    ['ctrl', { ctrlKey: true }],
    ['shift', { shiftKey: true }],
    ['alt', { altKey: true }],
    ['middle button', { button: 1 }],
  ])('ignores %s clicks', (_label, init) => {
    expect(click(renderAnchor('/en/articles'), init)).toBe(false);
  });

  it('ignores a click a previous handler already prevented', () => {
    expect(click(renderAnchor('/en/articles'), {}, { prevented: true })).toBe(
      false,
    );
  });

  it('ignores clicks that do not land on an anchor', () => {
    const button = document.createElement('button');
    document.body.append(button);

    expect(click(button)).toBe(false);
  });

  it('ignores external origins', () => {
    expect(click(renderAnchor('https://example.com/articles'))).toBe(false);
  });

  it.each([
    'mailto:hello@example.com',
    'tel:+15555550100',
    'javascript:void(0)',
  ])('ignores non-http links (%s)', (href) => {
    expect(click(renderAnchor(href))).toBe(false);
  });

  it('ignores anchors without an href', () => {
    const anchor = renderAnchor('/en/articles');
    anchor.removeAttribute('href');

    expect(click(anchor)).toBe(false);
  });

  it.each([
    [
      'target=_blank',
      (anchor: HTMLAnchorElement) => (anchor.target = '_blank'),
    ],
    [
      'download',
      (anchor: HTMLAnchorElement) => anchor.setAttribute('download', ''),
    ],
    ['rel=external', (anchor: HTMLAnchorElement) => (anchor.rel = 'external')],
    [
      'explicit opt-out',
      (anchor: HTMLAnchorElement) =>
        anchor.setAttribute('data-navigation-progress', 'ignore'),
    ],
  ])('ignores %s anchors', (_label, mutate) => {
    const anchor = renderAnchor('/en/articles');
    mutate(anchor);

    expect(click(anchor)).toBe(false);
  });

  it('ignores hash-only links', () => {
    expect(click(renderAnchor('#section'))).toBe(false);
  });

  it('ignores links to the current path and query', () => {
    window.history.replaceState({}, '', '/en/articles?page=2');

    expect(click(renderAnchor('/en/articles?page=2'))).toBe(false);
  });

  it('ignores trailing-slash variants of the current path', () => {
    window.history.replaceState({}, '', '/en/articles/');

    expect(click(renderAnchor('/en/articles'))).toBe(false);
  });

  it('tracks a query change on the current path', () => {
    window.history.replaceState({}, '', '/en/search');

    expect(click(renderAnchor('/en/search?q=test'))).toBe(true);
  });
});
