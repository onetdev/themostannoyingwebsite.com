import type { Page } from '@playwright/test';
import { allDisabledExperimentPreferencesState } from '../fixtures/experiment-preferences';
import { acceptedUserGrantsState } from '../fixtures/user-grants';
import {
  setExperimentPreferences,
  setUserGrants,
  setUserPreferences,
} from './zustand';

/**
 * Sets up the default E2E test state by disabling all annoyances, accepting cookies,
 * and enabling keyboard shortcuts with character keys active.
 * @param page The Playwright page object.
 */
export async function setupE2eTestState(page: Page) {
  await setExperimentPreferences(page, allDisabledExperimentPreferencesState);
  await setUserGrants(page, acceptedUserGrantsState);
  await setUserPreferences(page, {
    hotkeysEnabled: true,
    suspendCharacterKeys: false,
  });
}
