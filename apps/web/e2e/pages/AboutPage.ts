import type { Page } from '@playwright/test';

import { getSharedLocators } from './shared/Shared';

export const getAboutPage = (page: Page) => {
  const shared = getSharedLocators(page);

  return {
    ...shared,

    headline: page.getByRole('heading', { name: 'About' }),

    lastUpdated: page.locator('time'),

    tableOfContents: page.getByRole('navigation', { name: 'On this page' }),

    crossPromoMention: page.getByText(/want to cross-promote MAW/i),

    crossPromoLink: page
      .locator('li', { hasText: 'Cross-promote:' })
      .getByRole('link', { name: 'Contact page' }),

    realityCheckHeading: page.getByRole('heading', {
      name: /What.s Real vs\. Simulated/,
    }),

    realityCheckTable: page.getByRole('table'),

    boundariesHeading: page.getByRole('heading', {
      name: /What We Won.t Build/,
    }),

    boundariesContent: page.getByText(/No real malware/),

    audienceHeading: page.getByRole('heading', { name: 'Who This Is For' }),

    realPartHeading: page.getByRole('heading', { name: 'The Real Part' }),

    realPartContent: page.getByText(/feeds that never end/),

    cultureSatireContent: page.getByText(
      /Pop-culture and internet-culture satire/,
    ),

    goto: async () => {
      await page.goto('/en/about');
    },
  };
};
