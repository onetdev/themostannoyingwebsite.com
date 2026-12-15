import type { Page } from '@playwright/test';

import { getSharedLocators } from './shared/Shared';

export const getExperimentsPage = (page: Page) => {
  const shared = getSharedLocators(page);
  const root = page.getByTestId('experiments-page');

  return {
    ...shared,

    root,
    headline: page.getByRole('heading', { name: 'Experiments', level: 1 }),
    cards: page.getByTestId('experiment-card'),
    count: page.getByTestId('experiments-count'),
    enableAll: root.getByRole('button', { name: 'Enable all' }),
    disableAll: root.getByRole('button', { name: 'Disable all' }),
    filter: (value: string) => page.getByTestId(`experiment-filter-${value}`),
    card: (key: string) =>
      page.locator(`[data-testid="experiment-card"][data-pain-point="${key}"]`),
    toggle: (key: string) => page.getByTestId(`experiment-toggle-${key}`),

    goto: async () => {
      await page.goto('/en/experiments');
      await page
        .locator('[data-testid="experiments-page"][data-hydrated="true"]')
        .waitFor();
    },
  };
};
