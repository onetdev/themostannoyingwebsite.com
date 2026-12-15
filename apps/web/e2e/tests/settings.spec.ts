import { expect, test } from '@playwright/test';

import { getExperimentsPage } from '../pages/ExperimentsPage';
import { getSettingsPage } from '../pages/SettingsPage';
import { setupE2eTestState } from '../utils/setup';

test('settings page loads and its menu item is active', {
  tag: '@smoke',
}, async ({ page }) => {
  await setupE2eTestState(page);
  const settingsPage = getSettingsPage(page);
  await settingsPage.goto();

  await page.getByRole('button', { name: 'Personal' }).click();
  await expect(settingsPage.activeMenuItem).toHaveAccessibleName('Settings');
  await expect(settingsPage.headline).toBeVisible();
});

test('settings links to the standalone experiments page', async ({ page }) => {
  await setupE2eTestState(page);
  const settingsPage = getSettingsPage(page);
  await settingsPage.goto();

  await expect(page.getByTestId('experiments-page')).not.toBeVisible();
  await settingsPage.experimentsLink.click();

  await expect(page).toHaveURL(/\/en\/experiments\/?$/);
  await expect(getExperimentsPage(page).headline).toBeVisible();
});

test('locked account data links to the login page', async ({ page }) => {
  await setupE2eTestState(page);
  const settingsPage = getSettingsPage(page);
  await settingsPage.goto();

  const fields = page.getByTestId('account-fields');
  await expect(fields).toHaveAttribute('inert', '');
  await expect(fields).toHaveAttribute('aria-hidden', 'true');
  await expect(fields.locator('input')).toHaveCount(7);

  await settingsPage.accountLoginLink.click();
  await expect(page).toHaveURL(/\/en\/user\/login\/?$/);
});

test('experience overview reflects disabled experiments', async ({ page }) => {
  await setupE2eTestState(page);
  const settingsPage = getSettingsPage(page);
  await settingsPage.goto();
  await expect(page.getByTestId('experience-overview')).toHaveAttribute(
    'data-hydrated',
    'true',
  );

  const overview = page.getByTestId('experience-overview');
  await expect(page.getByTestId('settings-experiments-count')).toHaveText(
    /^0 of \d+ experiments running$/,
  );
  await expect(
    overview.getByRole('button', { name: 'Disable all' }),
  ).toBeDisabled();
});

test('non-negotiable list includes the mandatory annoyances', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const settingsPage = getSettingsPage(page);
  await settingsPage.goto();

  const list = page.getByTestId('non-negotiable-settings');
  for (const label of [
    'AI subscription plans for nothing',
    'Countdowns for deals that already expired',
    'Purchase notifications from nobody',
    "Comments from people who aren't here",
    'Monthly donation beg banner',
    'Mandatory captcha challenges',
  ]) {
    await expect(list.getByText(label)).toBeVisible();
  }
  for (const removed of [
    'Impossible login',
    'Impossible signup',
    'Impossible password reminder',
  ]) {
    await expect(list.getByText(removed)).toHaveCount(0);
  }
  await expect(list.getByText('Flaim your phone')).toHaveCount(1);
});

test('session diagnostics start collapsed and can be expanded', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const settingsPage = getSettingsPage(page);
  await settingsPage.goto();

  const diagnostics = page.getByTestId('session-diagnostics');
  const trigger = diagnostics.getByRole('button', {
    name: /Session diagnostics/,
  });

  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(diagnostics.getByText('Navigation count')).toBeHidden();

  await trigger.click();

  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(diagnostics.getByText('Navigation count')).toBeVisible();
  await expect(diagnostics.getByText('Flaim survey result')).toBeVisible();
});

test('clearing local data removes stored values and reloads', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const settingsPage = getSettingsPage(page);
  await settingsPage.goto();

  await page.evaluate(() =>
    window.localStorage.setItem('settings-test-value', 'present'),
  );

  await page.getByTestId('reset-local-data').click();
  await expect(
    page.getByRole('heading', { name: 'Clear all local data?' }),
  ).toBeVisible();

  await Promise.all([
    page.waitForNavigation(),
    page.getByTestId('reset-local-data-confirm').click(),
  ]);

  await expect
    .poll(() =>
      page.evaluate(() => window.localStorage.getItem('settings-test-value')),
    )
    .toBeNull();
});
