import { expect, test } from '@playwright/test';

import { getExperimentsPage } from '../pages/ExperimentsPage';
import { getHomePage } from '../pages/HomePage';
import { setupE2eTestState } from '../utils/setup';
import { signalDismissDialog } from '../utils/ui';
import { getExperimentPreferences } from '../utils/zustand';

test('experiments page is reachable from the personal menu', {
  tag: '@smoke',
}, async ({ page }) => {
  await setupE2eTestState(page);
  const homePage = getHomePage(page);
  await homePage.goto();

  await page.getByRole('button', { name: 'Personal' }).click();
  await expect(homePage.menuItem.experiments).toBeVisible();
  await homePage.menuItem.experiments.click();

  await expect(page).toHaveURL(/\/en\/experiments\/?$/);
  await expect(getExperimentsPage(page).headline).toBeVisible();
});

test('experiments page loads, highlights its menu item, and lists every experiment', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const experimentsPage = getExperimentsPage(page);
  await experimentsPage.goto();

  await page.getByRole('button', { name: 'Personal' }).click();
  await expect(experimentsPage.activeMenuItem).toHaveAccessibleName(
    'Experiments',
  );
  await expect(experimentsPage.cards).toHaveCount(20);
  await expect(experimentsPage.count).toHaveText('0 of 20 experiments running');
});

test('an experiment can be toggled from its card switch and persisted', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const experimentsPage = getExperimentsPage(page);
  await experimentsPage.goto();

  const card = experimentsPage.card('deadPixel');
  await expect(card).toHaveAttribute('data-active', 'false');

  await experimentsPage.toggle('deadPixel').click();

  await expect(card).toHaveAttribute('data-active', 'true');
  await expect(card).toContainText('Running');
  await expect(experimentsPage.count).toHaveText('1 of 20 experiments running');

  const stored = await getExperimentPreferences(page);
  expect(stored?.state.flags.deadPixel).toBe(true);
});

test('category filters narrow the grid and restore all experiments', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const experimentsPage = getExperimentsPage(page);
  await experimentsPage.goto();

  const categoryFilter = experimentsPage.filter('browserHijacking');
  await categoryFilter.click();

  await expect(categoryFilter).toHaveAttribute('aria-pressed', 'true');
  await expect(experimentsPage.cards).toHaveCount(5);

  await experimentsPage.filter('all').click();

  await expect(experimentsPage.cards).toHaveCount(20);
});

test('enable all and disable all update every experiment', async ({ page }) => {
  await setupE2eTestState(page);
  const experimentsPage = getExperimentsPage(page);
  await experimentsPage.goto();

  signalDismissDialog(page);
  await experimentsPage.enableAll.click();

  await expect(experimentsPage.count).toHaveText(
    '20 of 20 experiments running',
  );
  await expect(
    experimentsPage.cards.and(
      page.locator('[data-testid="experiment-card"][data-active="false"]'),
    ),
  ).toHaveCount(0);

  await experimentsPage.disableAll.click();

  await expect(experimentsPage.count).toHaveText('0 of 20 experiments running');
  await expect(
    experimentsPage.cards.and(
      page.locator('[data-testid="experiment-card"][data-active="true"]'),
    ),
  ).toHaveCount(0);
});

test('screensaver options stay visible but disabled while off', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const experimentsPage = getExperimentsPage(page);
  await experimentsPage.goto();

  const options = page.getByTestId('screensaver-settings');
  await expect(options).toBeVisible();
  await expect(options).toHaveAttribute('data-enabled', 'false');
  await expect(page.getByTestId('screensaver-disabled-overlay')).toBeVisible();
  await expect(page.getByTestId('screensaver-variant-select')).toBeDisabled();
  await expect(page.getByTestId('screensaver-timeout-select')).toBeDisabled();
  await expect(page.getByTestId('screensaver-preview-button')).toBeDisabled();
});

test('screensaver options enable when its experiment runs', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const experimentsPage = getExperimentsPage(page);
  await experimentsPage.goto();

  await experimentsPage.toggle('screensaver').click();

  await expect(page.getByTestId('screensaver-settings')).toHaveAttribute(
    'data-enabled',
    'true',
  );
  await expect(page.getByTestId('screensaver-disabled-overlay')).toHaveCount(0);
  await expect(page.getByTestId('screensaver-variant-select')).toBeEnabled();
  await expect(page.getByTestId('screensaver-timeout-select')).toBeEnabled();
  await expect(page.getByTestId('screensaver-preview-button')).toBeEnabled();
  await expect(experimentsPage.card('screensaver')).toContainText('Running');
});

test('screensaver preview opens immediately and closes on click', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const experimentsPage = getExperimentsPage(page);
  await experimentsPage.goto();

  await experimentsPage.toggle('screensaver').click();
  await page.getByTestId('screensaver-preview-button').click();

  const overlay = page.getByTestId('screensaver-overlay');
  await expect(overlay).toBeVisible();
  await expect(overlay).toHaveAttribute('data-preview', 'true');

  await overlay.click();

  await expect(overlay).toHaveCount(0);
});

test('possessed cursor applies and restores from the experiments page', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const experimentsPage = getExperimentsPage(page);
  await experimentsPage.goto();

  const toggle = experimentsPage.toggle('possessedCursor');
  const html = page.locator('html');
  await expect(toggle).not.toBeChecked();

  await toggle.click();

  await expect(html).toHaveAttribute('data-possessed-cursor', 'true');

  const cursor = await page.evaluate(
    () => getComputedStyle(document.body).cursor,
  );
  expect(cursor).toContain('/assets/cursors/');

  await toggle.click();

  await expect(html).not.toHaveAttribute('data-possessed-cursor');
});
