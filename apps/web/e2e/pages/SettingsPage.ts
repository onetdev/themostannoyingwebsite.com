import type { Page } from '@playwright/test';

import { getSharedLocators } from './shared/Shared';

export const getSettingsPage = (page: Page) => {
  const shared = getSharedLocators(page);

  return {
    ...shared,

    headline: page.getByRole('heading', { name: 'Settings' }),
    experimentsLink: page.getByRole('link', { name: 'Manage experiments' }),
    accountLoginLink: page.getByRole('link', {
      name: /You must be logged in to edit your data/,
    }),

    goto: async () => {
      await page.goto('/en/settings');
      await page.getByTestId('preferences-settings').waitFor();
    },
  };
};
