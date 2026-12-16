import { expect, test } from '@playwright/test';

import { allDisabledExperimentPreferencesState } from '../fixtures/experiment-preferences';
import { getHomePage } from '../pages/HomePage';
import { fetchFirstShort } from '../utils/content-api';
import { setupE2eTestState } from '../utils/setup';
import {
  getExperimentPreferences,
  setExperimentPreferences,
} from '../utils/zustand';

test('home loads and has articles', { tag: '@sanity' }, async ({ page }) => {
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();

  await expect(homePage.activeMenuItem).toHaveText('Home');

  await expect(homePage.homeArticles).toBeVisible();

  const smallCoverArticleItemsLength = await homePage.homeArticles
    .getByTestId('small-cover-article-item')
    .count();
  expect(smallCoverArticleItemsLength).toBeGreaterThanOrEqual(1);
  expect(smallCoverArticleItemsLength).toBeLessThanOrEqual(5);
});

test('home landing surfaces opt into impression tracking', async ({ page }) => {
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();

  await expect(homePage.landingHero).toHaveAttribute(
    'data-track-impression',
    'home:hero',
  );
  await expect(homePage.experimentWall).toHaveAttribute(
    'data-track-impression',
    'home:experiment-wall',
  );
  await expect(homePage.landingOutro).toHaveAttribute(
    'data-track-impression',
    'home:outro',
  );
});

test('home uses smooth in-page scrolling', async ({ page }) => {
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();

  const scrollBehavior = await page.evaluate(
    () => getComputedStyle(document.documentElement).scrollBehavior,
  );

  expect(scrollBehavior).toBe('smooth');
});

test('hero toggle turns everything off when experiments are running', async ({
  page,
}) => {
  await setupE2eTestState(page);

  const enabledFlags = [
    'deadPixel',
    'screensaver',
    'possessedCursor',
    'stickyVideo',
    'promotions.flaps',
    'promotions.oneByOne',
    'disableContextMenu',
  ] as const;
  const flags = { ...allDisabledExperimentPreferencesState.flags };
  for (const key of enabledFlags) {
    flags[key] = true;
  }
  await setExperimentPreferences(page, {
    ...allDisabledExperimentPreferencesState,
    flags,
    publicLevel: {
      current: enabledFlags.length,
      max: allDisabledExperimentPreferencesState.publicLevel.max,
    },
  });

  const homePage = getHomePage(page);
  await homePage.goto();

  await expect(homePage.painMeterCount).toHaveText('7');
  await expect(homePage.painMeterRating).toHaveText('A wee bit cursed');

  await homePage.turnOffExperiments.click();

  await expect(homePage.painMeterCount).toHaveText('0');
  await expect(homePage.painMeterRating).toHaveText('Innocent');
  await expect(page.getByText(/Turned off 7 experiments/)).toBeVisible();
});

test('hero toggle turns every experiment on when nothing is running', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();

  await expect(homePage.painMeterCount).toHaveText('0');

  await homePage.heroToggleAllOn.click();

  await expect(homePage.painMeterCount).toHaveText('20');
  await expect(page.getByText(/Turned on all 20 experiments/)).toBeVisible();
});

test('outro turn-on enables every experiment and toasts', async ({ page }) => {
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();

  await expect(homePage.painMeterCount).toHaveText('0');
  await homePage.outroTurnOn.click();

  await expect(homePage.painMeterCount).toHaveText('20');
  await expect(page.getByText(/Turned on all 20 experiments/)).toBeVisible();
});

test('outro lucky button opens a random page', async ({ page }) => {
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();

  await page.getByRole('button', { name: "I'm feeling lucky" }).click();

  await expect(page).toHaveURL(
    /\/(articles|shorts|dilf|only-spams|hot-things|flaim-a-phone|games\/egg-tower|plans|achievements|about|donate|search|settings|virgin)\/?$/,
  );
});

test('home presents the landing hero, experiment wall, and experience district', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();

  await expect(homePage.landingHero).toBeVisible();
  await expect(homePage.experimentWall).toBeVisible();
  await expect(homePage.experimentCells).toHaveCount(20);
  await expect(homePage.experienceDistrict).toBeVisible();
  await expect(homePage.experienceCards).toHaveCount(7);
  await expect(homePage.landingOutro).toBeVisible();
  await expect(homePage.landingOutroWave).toBeVisible();
});

test('experiment wall toggles a pain point and stores it locally', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();

  const cell = homePage.experimentWall.locator(
    '[data-pain-point="clipboardMarker"]',
  );

  await expect(cell).toHaveAttribute('aria-pressed', 'false');
  await cell.click();
  await expect(cell).toHaveAttribute('aria-pressed', 'true');
  await expect(homePage.experimentInspector).toContainText(
    'Clipboard branding mark',
  );

  const stored = await getExperimentPreferences(page);
  expect(stored?.state.flags.clipboardMarker).toBe(true);
});

test('home surfaces shorts and links to the player', async ({
  page,
  request,
}) => {
  const short = await fetchFirstShort(request);
  test.skip(short === undefined, 'The Content API does not expose shorts yet.');

  if (!short) {
    return;
  }

  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();

  await expect(homePage.shortsSection).toBeVisible();
  await expect(homePage.shortItems.first()).toBeVisible();
  await expect(homePage.shortsArchiveLink).toHaveAttribute(
    'href',
    /\/en\/shorts\/$/,
  );

  await homePage.shortItems.first().click();
  await expect(page).toHaveURL(/\/en\/shorts\/[^/]+\/$/);
  await expect(page.getByTestId('short-player-page')).toBeVisible();

  await page.getByRole('button', { name: 'Close player' }).click();
  await expect(page).toHaveURL(/\/en\/?$/);

  await homePage.shortsArchiveLink.click();
  await expect(page).toHaveURL(/\/en\/shorts\/$/);
});

test('home shorts carousel scrolls to the archive tile', async ({
  page,
  request,
}) => {
  const short = await fetchFirstShort(request);
  test.skip(short === undefined, 'The Content API does not expose shorts yet.');

  if (!short) {
    return;
  }

  await page.setViewportSize({ width: 900, height: 900 });
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();

  await expect(homePage.shortsNext).toBeVisible();
  await expect(homePage.shortsNext).toHaveCSS('cursor', 'pointer');
  await expect(homePage.shortsTrack).toHaveCSS('mask-image', /linear-gradient/);
  await homePage.shortsNext.click();

  await expect(homePage.shortsPrevious).toBeVisible();

  // The shelf length depends on Content API data. Advance the carousel until
  // the trailing archive tile is actually visible instead of assuming one
  // page of clips.
  const isArchiveInViewport = () =>
    homePage.shortsArchiveLink.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return (
        rect.left < window.innerWidth &&
        rect.right > 0 &&
        rect.top < window.innerHeight &&
        rect.bottom > 0
      );
    });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (await isArchiveInViewport()) {
      break;
    }

    if (!(await homePage.shortsNext.isVisible())) {
      break;
    }

    await homePage.shortsNext.click();
    await page.waitForTimeout(350);
  }

  await expect(homePage.shortsArchiveLink).toBeInViewport();
});

test('home article carousel scrolls to the archive tile', async ({ page }) => {
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();

  await expect(homePage.articleCarousel).toBeVisible();
  await expect(homePage.articlesNext).toBeVisible();
  await expect(homePage.articlesNext).toHaveCSS('cursor', 'pointer');
  await expect(homePage.articleTrack).toHaveCSS(
    'mask-image',
    /linear-gradient/,
  );

  await homePage.articlesNext.click();
  await expect(homePage.articlesPrevious).toBeVisible();

  const isArchiveInViewport = () =>
    homePage.articlesArchiveLink.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return (
        rect.left < window.innerWidth &&
        rect.right > 0 &&
        rect.top < window.innerHeight &&
        rect.bottom > 0
      );
    });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (await isArchiveInViewport()) {
      break;
    }

    if (!(await homePage.articlesNext.isVisible())) {
      break;
    }

    await homePage.articlesNext.click();
    await page.waitForTimeout(350);
  }

  await expect(homePage.articlesArchiveLink).toBeInViewport();

  await homePage.articlesArchiveLink.click();
  await expect(page).toHaveURL(/\/en\/articles\/$/);
});
