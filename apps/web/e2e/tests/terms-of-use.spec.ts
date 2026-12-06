import { expect, test } from '@playwright/test';

import { getTermsOfUsePage } from '../pages/TermsOfUsePage';
import { setupE2eTestState } from '../utils/setup';

test('terms of use page loads from the content API', { tag: '@smoke' }, async ({
  page,
}) => {
  await setupE2eTestState(page);
  const termsOfUsePage = getTermsOfUsePage(page);
  await termsOfUsePage.goto();

  await expect(termsOfUsePage.headline).toBeVisible();
  await expect(termsOfUsePage.ageEligibility).toBeVisible();
});
