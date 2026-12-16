import { expect, test } from '@playwright/test';

import { getAboutPage } from '../pages/AboutPage';
import { setupE2eTestState } from '../utils/setup';

test.beforeEach(async ({ page }) => {
  await setupE2eTestState(page);
  await getAboutPage(page).goto();
});

test('about page loads from the content API and its menu item is active', {
  tag: '@smoke',
}, async ({ page }) => {
  const aboutPage = getAboutPage(page);

  await expect(aboutPage.headline).toBeVisible();
  await expect(aboutPage.lastUpdated).toBeVisible();
  await page.getByRole('button', { name: 'The project' }).click();
  await expect(aboutPage.activeMenuItem).toHaveText('About');
});

test('about page renders a table of contents for its sections', async ({
  page,
}) => {
  const aboutPage = getAboutPage(page);

  await expect(aboutPage.tableOfContents).toBeVisible();
  await expect(
    aboutPage.tableOfContents.getByRole('link', { name: 'Contributing' }),
  ).toBeVisible();
});

test('about page mentions cross-promotions', async ({ page }) => {
  const aboutPage = getAboutPage(page);

  await expect(aboutPage.crossPromoMention).toBeVisible();
  await expect(aboutPage.crossPromoLink).toHaveAttribute(
    'href',
    /\/en\/contact\/?#cross-promo$/,
  );
});

test('about page explains what is real and what is not', async ({ page }) => {
  const aboutPage = getAboutPage(page);

  await expect(aboutPage.realityCheckHeading).toBeVisible();
  await expect(aboutPage.realityCheckTable).toBeVisible();
  await expect(aboutPage.boundariesHeading).toBeVisible();
  await expect(aboutPage.boundariesContent).toBeVisible();
});

test('about page speaks to both older and younger internet users', async ({
  page,
}) => {
  const aboutPage = getAboutPage(page);

  await expect(aboutPage.audienceHeading).toBeVisible();
  await expect(aboutPage.realPartHeading).toBeVisible();
  await expect(aboutPage.realPartContent).toBeVisible();
  await expect(aboutPage.cultureSatireContent).toBeVisible();
});
