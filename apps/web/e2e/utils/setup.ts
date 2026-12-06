import type { Page } from '@playwright/test';
import { allDisabledPainPreferencesState } from '../fixtures/pain-preferences';
import { acceptedUserGrantsState } from '../fixtures/user-grants';
import {
  setPainPreferences,
  setUserGrants,
  setUserPreferences,
} from './zustand';

/**
 * Sets up the default E2E test state by disabling all annoyances, accepting cookies,
 * and enabling keyboard shortcuts with character keys active.
 * @param page The Playwright page object.
 */
export async function setupE2eTestState(page: Page) {
  await setPainPreferences(page, allDisabledPainPreferencesState);
  await setUserGrants(page, acceptedUserGrantsState);
  await setUserPreferences(page, {
    hotkeysEnabled: true,
    suspendCharacterKeys: false,
  });
}
