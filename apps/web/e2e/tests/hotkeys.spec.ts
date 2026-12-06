import { expect, type Page, test } from '@playwright/test';

import { getHomePage } from '../pages/HomePage';
import { getSearchPage } from '../pages/SearchPage';
import { getShortsPlayerPage } from '../pages/ShortsPlayerPage';
import { fetchFirstShort } from '../utils/content-api';
import { setupE2eTestState } from '../utils/setup';

const getHotkeysDialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Keyboard shortcuts' });

const waitForHydration = (page: Page) => page.waitForLoadState('networkidle');

test('opens the shortcut dialog with F1 and closes with Escape', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();
  await waitForHydration(page);

  await page.keyboard.press('F1');

  const dialog = getHotkeysDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('F1', { exact: true })).toBeVisible();
  await expect(dialog.getByText('G then H', { exact: true })).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(dialog).toBeHidden();
});

test('focuses the header search field with / and types a slash', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();
  await waitForHydration(page);

  const searchInput = homePage.searchForm.locator('input[name="search"]');

  await page.keyboard.press('/');

  await expect(searchInput).toBeFocused();

  await page.keyboard.type('/test');

  await expect(searchInput).toHaveValue('/test');
});

test('focuses the page search field on the search route', async ({ page }) => {
  await setupE2eTestState(page);
  const searchPage = getSearchPage(page);
  await searchPage.goto();
  await waitForHydration(page);

  await page.keyboard.press('/');

  await expect(searchPage.searchInput).toBeFocused();
});

test('navigates to search and focuses on a mobile viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();
  await waitForHydration(page);

  await page.keyboard.press('/');

  await expect(page).toHaveURL('/en/search/');
  await expect(getSearchPage(page).searchInput).toBeFocused();
});

test('navigates home with G then H', async ({ page }) => {
  await setupE2eTestState(page);
  await page.goto('/en/search');
  await waitForHydration(page);

  await page.keyboard.press('g');
  await page.keyboard.press('h');

  await expect(page).toHaveURL('/en/');
});

test('navigates to settings with G then comma', async ({ page }) => {
  await setupE2eTestState(page);
  await page.goto('/en/search');
  await waitForHydration(page);

  await page.keyboard.press('g');
  await page.keyboard.press(',');

  await expect(page).toHaveURL('/en/settings/');
});

test('the footer trigger still opens the dialog when hotkeys are disabled', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();
  await waitForHydration(page);

  const footerTrigger = page
    .getByRole('contentinfo')
    .getByRole('button', { name: 'Keyboard shortcuts' });

  await footerTrigger.click();

  const dialog = getHotkeysDialog(page);
  await expect(dialog).toBeVisible();

  const enabledSwitch = dialog.getByRole('switch', {
    name: 'Enable keyboard shortcuts',
  });
  await expect(enabledSwitch).toHaveAttribute('aria-checked', 'true');

  await enabledSwitch.click();
  await expect(enabledSwitch).toHaveAttribute('aria-checked', 'false');

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.keyboard.press('F1');
  await expect(dialog).toBeHidden();

  await footerTrigger.click();
  await expect(dialog).toBeVisible();
  await expect(enabledSwitch).toHaveAttribute('aria-checked', 'false');

  await enabledSwitch.click();
  await expect(enabledSwitch).toHaveAttribute('aria-checked', 'true');
});

test('settings preferences can disable hotkeys', async ({ page }) => {
  await setupE2eTestState(page);
  await page.goto('/en/settings');
  await waitForHydration(page);

  const toggle = page.getByRole('switch', {
    name: 'Enable keyboard shortcuts',
  });

  await expect(toggle).toHaveAttribute('aria-checked', 'true');

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');

  await page.keyboard.press('F1');
  await expect(getHotkeysDialog(page)).toBeHidden();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
});

test('opens the shortcut dialog on the videos page', async ({
  page,
  request,
}) => {
  const short = await fetchFirstShort(request);
  test.skip(short === undefined, 'The Content API does not expose shorts yet.');

  if (!short) {
    return;
  }

  await setupE2eTestState(page);
  const shortsPage = getShortsPlayerPage(page);
  await shortsPage.goto(short.slug);
  await waitForHydration(page);

  await page.getByRole('button', { name: /Mute|Unmute/ }).focus();
  await page.keyboard.press('F1');

  const dialog = getHotkeysDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Video player').first()).toBeVisible();
  await expect(dialog.getByText('Next short')).toBeVisible();
  await expect(dialog.getByText('Close the player')).toBeVisible();
  await expect(
    dialog.getByText(
      'Some shortcuts are paused while another surface owns the keyboard.',
    ),
  ).toBeVisible();

  const videoGroup = dialog.locator('section', { hasText: 'Video player' });
  await expect(videoGroup.getByText('Disabled', { exact: true })).toHaveCount(
    0,
  );
  await expect(dialog.getByText('Go to home')).toBeHidden();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('dialog switches keep Space while video hotkeys are active', async ({
  page,
  request,
}) => {
  const short = await fetchFirstShort(request);
  test.skip(short === undefined, 'The Content API does not expose shorts yet.');

  if (!short) {
    return;
  }

  await setupE2eTestState(page);
  const shortsPage = getShortsPlayerPage(page);
  await shortsPage.goto(short.slug);
  await waitForHydration(page);

  await page.keyboard.press('F1');

  const dialog = getHotkeysDialog(page);
  await expect(dialog).toBeVisible();

  const toggle = dialog.getByRole('switch', {
    name: 'Enable keyboard shortcuts',
  });

  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await page.keyboard.press('Space');
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
});

test('shows suspended shortcuts when hiding unavailable ones is off', async ({
  page,
  request,
}) => {
  const short = await fetchFirstShort(request);
  test.skip(short === undefined, 'The Content API does not expose shorts yet.');

  if (!short) {
    return;
  }

  await setupE2eTestState(page);
  const shortsPage = getShortsPlayerPage(page);
  await shortsPage.goto(short.slug);
  await waitForHydration(page);

  await page.keyboard.press('F1');

  const dialog = getHotkeysDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Go to home')).toBeHidden();

  await dialog
    .getByRole('switch', { name: 'Hide unavailable shortcuts' })
    .click();

  await expect(dialog.getByText('Go to home')).toBeVisible();
  await expect(
    dialog.getByText('Suspended', { exact: true }).first(),
  ).toBeVisible();
});

test('opens the shortcut dialog from fullscreen', async ({ page, request }) => {
  const short = await fetchFirstShort(request);
  test.skip(short === undefined, 'The Content API does not expose shorts yet.');

  if (!short) {
    return;
  }

  await setupE2eTestState(page);
  const shortsPage = getShortsPlayerPage(page);
  await shortsPage.goto(short.slug);
  await waitForHydration(page);

  await page.keyboard.press('f');

  const isFullscreen = await page.evaluate(() =>
    Boolean(document.fullscreenElement),
  );
  test.skip(!isFullscreen, 'The headless browser did not enter fullscreen.');

  await page.keyboard.press('F1');

  await expect(getHotkeysDialog(page)).toBeVisible();
});
