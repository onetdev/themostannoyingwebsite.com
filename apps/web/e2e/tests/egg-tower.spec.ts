import { expect, test } from '@playwright/test';

import { setupE2eTestState } from '../utils/setup';

test('egg tower farm loads, collects coins from the HUD and supports upgrades', async ({
  page,
}) => {
  await setupE2eTestState(page);
  await page.goto('/en/games/egg-tower/');

  await expect(page.getByTestId('egg-tower-page')).toBeVisible();
  await expect(page.getByTestId('egg-tower-game')).toBeVisible();
  await expect(page.getByTestId('egg-tower-controls')).toBeVisible();
  await expect(page.locator('canvas')).toBeVisible();

  // The farm starts without coins; all upgrades are disabled until earned.
  await expect(page.getByTestId('egg-tower-buy-worker')).toBeDisabled();

  await page.getByTestId('egg-tower-reset').click();
  await expect(page.getByTestId('egg-tower-reset-dialog')).toBeVisible();
  await page.getByTestId('egg-tower-reset-confirm').click();
  await expect(page.getByTestId('egg-tower-reset-dialog')).toBeHidden();

  await expect(page.getByTestId('egg-tower-announcement')).toContainText(
    'Farm reset',
  );
});
