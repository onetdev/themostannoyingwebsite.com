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
