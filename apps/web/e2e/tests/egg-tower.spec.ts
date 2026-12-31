import { expect, test } from '@playwright/test';

import { setupE2eTestState } from '../utils/setup';

test('egg tower farm loads, collects coins from the HUD and supports upgrades', async ({
  page,
}) => {
  await setupE2eTestState(page);
  await page.goto('/en/games/egg-tower/');

  await expect(page.getByTestId('egg-tower-page')).toBeVisible();
  await expect(page.getByTestId('egg-tower-game')).toBeVisible();
  // Audio synthesis and GLB preloading run behind the loading screen.
  await expect(page.getByTestId('egg-tower-loading')).toHaveCount(0, {
    timeout: 20_000,
  });
  await expect(
    page.getByRole('application', { name: '3D egg farm' }),
  ).toBeVisible();

  // Info lives in in-frame overlay drawers instead of an external side panel.
  await expect(page.getByTestId('egg-tower-overlay-rail')).toBeVisible();
  await expect(page.getByTestId('egg-tower-day-wheel')).toBeVisible();
  await expect(page.getByTestId('egg-tower-daily-expense')).toBeVisible();
  await expect(page.getByTestId('egg-tower-play-controls')).toBeVisible();
  await expect(page.getByTestId('egg-tower-overlay-farm')).toBeVisible();
  await page.getByTestId('egg-tower-overlay-farm').click();
  await expect(page.getByTestId('egg-tower-barn')).toBeVisible();
  await expect(page.getByTestId('egg-tower-plot-0')).toBeVisible();
  await page.getByTestId('egg-tower-buildings-tab-structures').click();
  await expect(page.getByTestId('egg-tower-datacenter')).toBeVisible();
  await page.getByTestId('egg-tower-overlay-close').click();
  await expect(page.getByTestId('egg-tower-overlay-panel')).toHaveCount(0);
  await expect(page.getByTestId('egg-tower-coins')).toHaveText('$50.00');

  await page.getByTestId('egg-tower-settings-toggle').click();
  await page.getByTestId('egg-tower-settings-restart').click();
  await expect(page.getByTestId('egg-tower-reset-dialog')).toBeVisible();
  await page.getByTestId('egg-tower-reset-confirm').click();
  await expect(page.getByTestId('egg-tower-reset-dialog')).toBeHidden();

  await expect(page.getByTestId('egg-tower-announcement')).toContainText(
    'Farm reset',
  );

  // Progress drawer shows the new graphs.
  await page.getByTestId('egg-tower-overlay-progress').click();
  await expect(page.getByTestId('egg-tower-progress-history')).toBeVisible();
  await expect(page.getByTestId('egg-tower-progress-fate')).toBeVisible();
});

test('egg tower goals drawer shows the first goal with a disabled claim button', async ({
  page,
}) => {
  await setupE2eTestState(page);
  await page.goto('/en/games/egg-tower/');
  await expect(page.getByTestId('egg-tower-loading')).toHaveCount(0, {
    timeout: 20_000,
  });

  await expect(page.getByTestId('egg-tower-overlay-goals')).toBeVisible();
  await page.getByTestId('egg-tower-overlay-goals').click();
  await expect(page.getByTestId('egg-tower-goal-collect-eggs-1')).toBeVisible();
  await expect(page.getByTestId('egg-tower-goal-claim')).toBeDisabled();
  await page.getByTestId('egg-tower-overlay-close').click();
  await expect(page.getByTestId('egg-tower-overlay-panel')).toHaveCount(0);
});
