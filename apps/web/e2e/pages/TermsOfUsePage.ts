import type { Page } from '@playwright/test';

import { getSharedLocators } from './shared/Shared';

export const getTermsOfUsePage = (page: Page) => {
  const shared = getSharedLocators(page);

  return {
    ...shared,

    headline: page.getByRole('heading', {
      name: 'Terms of Use',
      exact: true,
    }),

    // Present in the Content API version, absent from the retired bundled MDX.
    ageEligibility: page.getByRole('heading', { name: /Age Eligibility/ }),

    goto: async () => {
      await page.goto('/en/terms-of-use');
    },
  };
};
