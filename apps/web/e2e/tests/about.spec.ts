import { expect, test } from '@playwright/test';

import { getAboutPage } from '../pages/AboutPage';
import { setupE2eTestState } from '../utils/setup';

test('about page loads and its menu item is active', { tag: '@smoke' }, async ({
  page,
}) => {
  await setupE2eTestState(page);
  const aboutPage = getAboutPage(page);
  await aboutPage.goto();

  await expect(aboutPage.activeMenuItem).toHaveText('About');
});

test('about page renders a table of contents for its sections', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const aboutPage = getAboutPage(page);
  await aboutPage.goto();

  await expect(aboutPage.tableOfContents).toBeVisible();
  await expect(
    aboutPage.tableOfContents.getByRole('link', { name: 'Contributing' }),
  ).toBeVisible();
});

test('about page mentions cross-promotions', async ({ page }) => {
  await setupE2eTestState(page);
  const aboutPage = getAboutPage(page);
  await aboutPage.goto();

  await expect(aboutPage.crossPromoMention).toBeVisible();
});

test('about page explains what is real and what is not', async ({ page }) => {
  await setupE2eTestState(page);
  const aboutPage = getAboutPage(page);
  await aboutPage.goto();

  await expect(aboutPage.realityCheckHeading).toBeVisible();
  await expect(aboutPage.boundariesHeading).toBeVisible();
  await expect(aboutPage.boundariesContent).toBeVisible();
});

test('about page speaks to both older and younger internet users', async ({
  page,
}) => {
  await setupE2eTestState(page);
  const aboutPage = getAboutPage(page);
  await aboutPage.goto();

  await expect(aboutPage.audienceHeading).toBeVisible();
  await expect(aboutPage.realPartHeading).toBeVisible();
  await expect(aboutPage.realPartContent).toBeVisible();
  await expect(aboutPage.cultureSatireContent).toBeVisible();
});
