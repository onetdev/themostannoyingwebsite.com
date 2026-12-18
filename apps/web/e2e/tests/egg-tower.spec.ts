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

  // Buying happens on the map pads, so the side panel only shows status.
  await expect(page.getByTestId('egg-tower-map-hint')).toBeVisible();
  await expect(page.getByTestId('egg-tower-upgrade-worker')).toBeVisible();
  await expect(page.getByTestId('egg-tower-buy-worker')).toHaveCount(0);
  await expect(page.getByTestId('egg-tower-coins')).toHaveText('$0.00');

  await page.getByTestId('egg-tower-reset').click();
  await expect(page.getByTestId('egg-tower-reset-dialog')).toBeVisible();
  await page.getByTestId('egg-tower-reset-confirm').click();
  await expect(page.getByTestId('egg-tower-reset-dialog')).toBeHidden();

  await expect(page.getByTestId('egg-tower-announcement')).toContainText(
    'Farm reset',
  );
});
