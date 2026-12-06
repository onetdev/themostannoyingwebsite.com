/**
 * Client-side heuristic for "this click starts a same-document navigation".
 *
 * The App Router has no global navigation event, so the progress bar infers
 * navigation intent from anchor clicks. The checks mirror the conditions
 * Next.js uses to decide whether it can handle a click client-side, plus an
 * explicit opt-out attribute.
 */
const IGNORE_ATTRIBUTE = 'data-navigation-progress';

const isModifiedClick = (event: MouseEvent): boolean =>
  event.button !== 0 ||
  event.metaKey ||
  event.ctrlKey ||
  event.shiftKey ||
  event.altKey;

const isIgnoredAnchor = (anchor: HTMLAnchorElement): boolean => {
  const target = anchor.getAttribute('target');

  return (
    (Boolean(target) && target !== '_self') ||
    anchor.hasAttribute('download') ||
    anchor.relList.contains('external') ||
    anchor.getAttribute(IGNORE_ATTRIBUTE) === 'ignore'
  );
};

const resolveAnchorUrl = (anchor: HTMLAnchorElement): URL | undefined => {
  if (!anchor.hasAttribute('href')) {
    return undefined;
  }

  try {
    return new URL(anchor.href, window.location.href);
  } catch {
    return undefined;
  }
};

const stripTrailingSlash = (path: string): string =>
  path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;

const isCurrentRoute = (url: URL): boolean =>
  stripTrailingSlash(url.pathname) ===
    stripTrailingSlash(window.location.pathname) &&
  url.search === window.location.search;

export function shouldTrackNavigation(event: MouseEvent): boolean {
  if (event.defaultPrevented || isModifiedClick(event)) {
    return false;
  }

  const target = event.target;

  if (!(target instanceof Element)) {
    return false;
  }

  const anchor = target.closest('a');

  if (!(anchor instanceof HTMLAnchorElement) || isIgnoredAnchor(anchor)) {
    return false;
  }

  const url = resolveAnchorUrl(anchor);

  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:')) {
    return false;
  }

  if (url.origin !== window.location.origin) {
    return false;
  }

  return !isCurrentRoute(url);
}
