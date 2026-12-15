import { expect, type Page, test } from '@playwright/test';

import { getAboutPage } from '../pages/AboutPage';
import { getAchievementsPage } from '../pages/AchievementsPage';
import { getArticlePage } from '../pages/ArticlePage';
import { getArticlesPage } from '../pages/ArticlesPage';
import { getAuthorPage } from '../pages/AuthorPage';
import { getDonatePage } from '../pages/DonatePage';
import { getExperimentsPage } from '../pages/ExperimentsPage';
import { getHomePage } from '../pages/HomePage';
import { getPlansPage } from '../pages/PlansPage';
import { getSearchPage } from '../pages/SearchPage';
import { getShortsPlayerPage } from '../pages/ShortsPlayerPage';
import { getLoginPage } from '../pages/user/LoginPage';
import { fetchFirstShort } from '../utils/content-api';
import { setupE2eTestState } from '../utils/setup';

type JsonLdNode = Record<string, unknown>;

const isJsonLdNode = (value: unknown): value is JsonLdNode =>
  typeof value === 'object' && value !== null;

const getJsonLdNodes = async (page: Page): Promise<JsonLdNode[]> => {
  const contents = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents();

  return contents.flatMap((content) => {
    const parsed: unknown = JSON.parse(content);
    if (isJsonLdNode(parsed) && Array.isArray(parsed['@graph'])) {
      return (parsed['@graph'] as unknown[]).filter(isJsonLdNode);
    }
    return isJsonLdNode(parsed) ? [parsed] : [];
  });
};

const findByType = (nodes: JsonLdNode[], type: string) =>
  nodes.find((node) => node['@type'] === type);

test('home exposes website, organization and blog structured data', async ({
  page,
}) => {
  await setupE2eTestState(page);
  await getHomePage(page).goto();

  const nodes = await getJsonLdNodes(page);

  // Regression: document-level structured data must live inside the document.
  // Rendering it from the pass-through locale layout placed it before <html>
  // and triggered React's "Cannot render a sync or defer <script> outside the
  // main document" warning.
  const scriptsOutsideBody = await page.evaluate(
    () =>
      Array.from(
        document.querySelectorAll('script[type="application/ld+json"]'),
      ).filter((script) => !document.body.contains(script)).length,
  );
  expect(scriptsOutsideBody).toBe(0);

  expect(findByType(nodes, 'Organization')).toBeDefined();
  expect(findByType(nodes, 'WebSite')).toBeDefined();

  const blog = findByType(nodes, 'Blog');
  expect(blog).toBeDefined();
  expect(Array.isArray(blog?.blogPost)).toBe(true);
});

test('articles archive exposes CollectionPage and ItemList structured data', async ({
  page,
}) => {
  await setupE2eTestState(page);
  await getArticlesPage(page).goto();

  const nodes = await getJsonLdNodes(page);
  const collection = findByType(nodes, 'CollectionPage');

  expect(collection).toBeDefined();
  expect(collection?.['@id']).toMatch(/\/en\/articles\/$/);
  expect(collection?.inLanguage).toBe('en');

  const list = findByType(nodes, 'ItemList');
  expect(list).toBeDefined();
  expect(Array.isArray(list?.itemListElement)).toBe(true);
});

test('about page exposes AboutPage structured data', async ({ page }) => {
  await setupE2eTestState(page);
  await getAboutPage(page).goto();

  const about = findByType(await getJsonLdNodes(page), 'AboutPage');

  expect(about).toBeDefined();
  expect(about?.['@id']).toMatch(/\/en\/about\/$/);
  expect(about?.inLanguage).toBe('en');
});

test('plans page exposes an ItemList of Product offers', async ({ page }) => {
  await setupE2eTestState(page);
  await getPlansPage(page).goto();

  const list = findByType(await getJsonLdNodes(page), 'ItemList');

  expect(list).toBeDefined();
  const itemListElement = list?.itemListElement as unknown[];
  expect(Array.isArray(itemListElement)).toBe(true);
  expect(itemListElement.length).toBeGreaterThanOrEqual(1);
});

test('article page exposes BlogPosting structured data', async ({ page }) => {
  await setupE2eTestState(page);
  const articlesPage = getArticlesPage(page);
  await articlesPage.goto();
  await articlesPage.featuredArticle.locator('a').click();

  const articlePage = getArticlePage(page);
  await expect(articlePage.articleItem).toBeVisible();

  const posting = findByType(await getJsonLdNodes(page), 'BlogPosting');

  expect(posting).toBeDefined();
  expect(typeof posting?.headline).toBe('string');
  expect(posting?.publisher).toEqual({
    '@id': 'https://www.themostannoyingwebsite.com/#organization',
  });
});

test('author profile exposes ProfilePage and Person structured data', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const articlesPage = getArticlesPage(page);
  await articlesPage.goto();
  await articlesPage.featuredArticle.locator('a').click();

  const articlePage = getArticlePage(page);
  await expect(articlePage.articleItem).toBeVisible();
  await articlePage.articleItem.locator('a[href*="/authors/"]').click();

  const authorPage = getAuthorPage(page);
  await expect(authorPage.authorItem).toBeVisible();

  const profile = findByType(await getJsonLdNodes(page), 'ProfilePage');

  expect(profile).toBeDefined();
  expect(profile?.['@id']).toMatch(/\/en\/authors\/[^/]+\/$/);
  expect(profile?.inLanguage).toBe('en');

  const person = profile?.mainEntity as Record<string, unknown> | undefined;
  expect(person?.['@type']).toBe('Person');
  expect(typeof person?.name).toBe('string');
});

test('experiments page exposes WebPage structured data', async ({ page }) => {
  await setupE2eTestState(page);
  await getExperimentsPage(page).goto();

  const nodes = await getJsonLdNodes(page);
  const webPage = findByType(nodes, 'WebPage');

  expect(webPage).toBeDefined();
  expect(webPage?.['@id']).toMatch(/\/en\/experiments\/$/);
  expect(webPage?.inLanguage).toBe('en');
});

test('search page is marked noindex', async ({ page }) => {
  await setupE2eTestState(page);
  await getSearchPage(page).goto();

  const robots = page.locator('meta[name="robots"]');
  await expect(robots).toHaveAttribute('content', /noindex/);
});

test('donate page exposes a DonateAction', async ({ page }) => {
  await setupE2eTestState(page);
  await getDonatePage(page).goto();

  const donate = findByType(await getJsonLdNodes(page), 'DonateAction');

  expect(donate).toBeDefined();
  expect(donate?.recipient).toEqual({
    '@id': 'https://www.themostannoyingwebsite.com/#organization',
  });
});

test('achievements page exposes an ItemList', async ({ page }) => {
  await setupE2eTestState(page);
  await getAchievementsPage(page).goto();

  const list = findByType(await getJsonLdNodes(page), 'ItemList');

  expect(list).toBeDefined();
  expect(typeof list?.numberOfItems).toBe('number');
});

test('site graph carries a stable organization name with localized website', async ({
  page,
}) => {
  await setupE2eTestState(page);
  await page.goto('/hu/');

  const nodes = await getJsonLdNodes(page);
  const organization = findByType(nodes, 'Organization');
  const website = findByType(nodes, 'WebSite');

  // Organization keeps the default-locale brand even on a localized page.
  expect(organization?.name).toBe('The Most Annoying Website');
  expect(website?.inLanguage).toBe('hu');
});

test('shorts player exposes VideoObject and breadcrumb structured data', async ({
  page,
  request,
}) => {
  const short = await fetchFirstShort(request);
  test.skip(short === undefined, 'The Content API does not expose shorts yet.');

  if (!short) {
    return;
  }

  await setupE2eTestState(page);
  await getShortsPlayerPage(page).goto(short.slug);

  const nodes = await getJsonLdNodes(page);
  const video = findByType(nodes, 'VideoObject');

  expect(video).toBeDefined();
  expect(video?.['@id']).toMatch(/\/en\/shorts\/[^/]+\/$/);
  expect(video?.inLanguage).toBe('en');
  // Search engines reject a VideoObject without a thumbnail; the node is only
  // emitted when the clip has a poster.
  expect(typeof video?.thumbnailUrl).toBe('string');
  expect(typeof video?.uploadDate).toBe('string');

  expect(findByType(nodes, 'BreadcrumbList')).toBeDefined();
});

test('auth pages are noindex but followable', async ({ page }) => {
  await setupE2eTestState(page);
  await getLoginPage(page).goto();

  const robots = page.locator('meta[name="robots"]');
  await expect(robots).toHaveAttribute('content', /noindex/);
  await expect(robots).toHaveAttribute('content', /follow/);
});

test('search form reflects the ?q= query parameter', async ({ page }) => {
  await setupE2eTestState(page);
  await page.goto('/en/search?q=banana');

  await expect(
    page.getByRole('main').getByPlaceholder('Search...'),
  ).toHaveValue('banana');
});
