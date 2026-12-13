import type { Page } from '@playwright/test';

import { getSharedLocators } from './shared/Shared';

export const getSettingsPage = (page: Page) => {
  const shared = getSharedLocators(page);
  const experimentPreferencesSection = page.getByTestId('pain-preferences');

  return {
    ...shared,

    headline: page.getByRole('heading', { name: 'Settings' }),

    experimentPreferences: {
      section: experimentPreferencesSection,
      disableAllButton: experimentPreferencesSection.getByRole('button', {
        name: 'Disable all',
      }),
      enableAllButton: experimentPreferencesSection.getByRole('button', {
        name: 'Enable all',
      }),
      togglesAll: experimentPreferencesSection.getByRole('switch'),
      togglesChecked: experimentPreferencesSection.getByRole('switch', {
        checked: true,
      }),
      togglesUnchecked: experimentPreferencesSection.getByRole('switch', {
        checked: false,
      }),
      detectAdblocker: experimentPreferencesSection.getByRole('switch', {
        name: 'Detect adblocker',
      }),
      backgroundAdFlap: experimentPreferencesSection.getByRole('switch', {
        name: 'Background ad flaps',
      }),
      oneByOne: experimentPreferencesSection.getByRole('switch', {
        name: 'Flaim a phone survey campaign',
      }),
      clipboardMarker: experimentPreferencesSection.getByRole('switch', {
        name: 'Clipboard branding mark',
      }),
      contentPaywall: experimentPreferencesSection.getByRole('switch', {
        name: 'Content paywall',
      }),
      deadPixel: experimentPreferencesSection.getByRole('switch', {
        name: 'Dead pixels',
      }),
      disableContextMenu: experimentPreferencesSection.getByRole('switch', {
        name: 'Disable context (right click) menu',
      }),
      exitPrompt: experimentPreferencesSection.getByRole('switch', {
        name: 'Exit prompt',
      }),
      historySpam: experimentPreferencesSection.getByRole('switch', {
        name: 'Browser History spam',
      }),
      mockChat: experimentPreferencesSection.getByRole('switch', {
        name: 'Mock support chat',
      }),
      newsletterModal: experimentPreferencesSection.getByRole('switch', {
        name: 'Newsletter popup modal',
      }),
      notifications: experimentPreferencesSection.getByRole('switch', {
        name: 'Notifications',
      }),
      possessedCursor: experimentPreferencesSection.getByRole('switch', {
        name: 'Possessed cursor',
      }),
      pageTitleInactiveArrayPaged: experimentPreferencesSection.getByRole(
        'switch',
        {
          name: 'Alternating title when tab is inactive',
        },
      ),
      searchDelay: experimentPreferencesSection.getByRole('switch', {
        name: 'Artificial search delay',
      }),
      searchDelayLabel: experimentPreferencesSection.getByText(
        'Artificial search delay',
        { exact: true },
      ),
      wheelOfFortune: experimentPreferencesSection.getByRole('switch', {
        name: 'Wheel of fortune',
      }),
      stickyVideo: experimentPreferencesSection.getByRole('switch', {
        name: 'Sticky video player',
      }),
    },

    goto: async () => {
      await page.goto('/en/settings');
      await page
        .locator('[data-testid="pain-preferences"][data-hydrated="true"]')
        .waitFor();
    },
  };
};
