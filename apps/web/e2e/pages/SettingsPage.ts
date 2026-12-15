import type { Page } from '@playwright/test';

import { getSharedLocators } from './shared/Shared';

export const getSettingsPage = (page: Page) => {
  const shared = getSharedLocators(page);

  return {
    ...shared,

    headline: page.getByRole('heading', { name: 'Settings' }),
    experimentsLink: page.getByRole('link', {
      name: 'Looking for experiments settings?',
    }),

    goto: async () => {
      await page.goto('/en/settings');
      await page.getByTestId('preferences-settings').waitFor();
    },
  };
};
