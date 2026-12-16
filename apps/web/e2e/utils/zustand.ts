import type { Page } from '@playwright/test';
import {
  ACHIEVEMENTS_STORAGE_KEY,
  type AchievementsState,
} from '@/features/achievements/stores';
import {
  EXPERIMENT_PREFERENCES_STORAGE_KEY,
  EXPERIMENT_PREFERENCES_VERSION,
  type ExperimentPreferencesState,
  USER_GRANTS_STORAGE_KEY,
  USER_PREFERENCES_STORAGE_KEY,
  type UserGrantsState,
  type UserPreferencesState,
} from '@/stores';

/**
 * Sets the state for the experiment preferences store in localStorage.
 * This script runs before the page loads.
 * @param page The Playwright page object.
 * @param state A partial state to merge with the initial state.
 */
export async function setExperimentPreferences(
  page: Page,
  state: ExperimentPreferencesState,
) {
  const valueToStore = {
    state,
    version: EXPERIMENT_PREFERENCES_VERSION,
  };

  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, value);
    },
    {
      key: EXPERIMENT_PREFERENCES_STORAGE_KEY,
      value: JSON.stringify(valueToStore),
    },
  );
}

/**
 * Sets the user preferences state in localStorage. This script runs before the
 * page loads.
 * @param page The Playwright page object.
 * @param partialState A partial state to merge with the initial state.
 */
export async function setUserPreferences(
  page: Page,
  partialState: Partial<UserPreferencesState>,
) {
  const valueToStore = {
    state: partialState,
    version: 2, // This version must match the one in the store config
  };

  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, value);
    },
    {
      key: USER_PREFERENCES_STORAGE_KEY,
      value: JSON.stringify(valueToStore),
    },
  );
}

/**
 * Gets the state for the experiment preferences store from localStorage.
 * @param page The Playwright page object.
 */
export async function getExperimentPreferences(page: Page) {
  return page.evaluate((key) => {
    const item = localStorage.getItem(key);
    return item
      ? (JSON.parse(item) as { state: ExperimentPreferencesState })
      : null;
  }, EXPERIMENT_PREFERENCES_STORAGE_KEY);
}

/**
 * Sets the state for the user grants store in localStorage.
 * This script runs before the page loads.
 * @param page The Playwright page object.
 * @param partialState A partial state to merge with the initial state.
 */
export async function setUserGrants(
  page: Page,
  partialState: Partial<UserGrantsState>,
) {
  const valueToStore = {
    state: partialState,
    version: 1, // This version must match the one in the store config
  };

  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, value);
    },
    {
      key: USER_GRANTS_STORAGE_KEY,
      value: JSON.stringify(valueToStore),
    },
  );
}

/**
 * Sets the state for the achievements store in localStorage.
 * This script runs before the page loads.
 * @param page The Playwright page object.
 * @param state A full or partial state to set.
 */
export async function setAchievements(
  page: Page,
  state: Partial<AchievementsState>,
) {
  const valueToStore = {
    state,
    version: 1, // This version must match the one in the store config
  };

  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, value);
    },
    {
      key: ACHIEVEMENTS_STORAGE_KEY,
      value: JSON.stringify(valueToStore),
    },
  );
}

/**
 * Gets the state for the achievements store from localStorage.
 * @param page The Playwright page object.
 */
export async function getAchievements(page: Page) {
  return page.evaluate((key) => {
    const item = localStorage.getItem(key);
    return item ? (JSON.parse(item) as { state: AchievementsState }) : null;
  }, ACHIEVEMENTS_STORAGE_KEY);
}
