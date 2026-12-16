import type { Page } from '@playwright/test';

import { getSharedLocators } from '../shared/Shared';

export const getLoginPage = (page: Page) => {
  const shared = getSharedLocators(page);
  const main = page.getByRole('main');
  const dialog = page.getByRole('dialog', {
    name: 'Use a passkey for The Most Annoying Website?',
  });

  return {
    ...shared,

    headline: page.getByRole('heading', { name: 'Login' }),
    emailInput: page.getByRole('textbox', { name: /^Email/ }),
    passwordInput: page.getByLabel('Password', { exact: true }),
    otpInput: page.getByLabel(/Authentication code/),
    rememberMeCheckbox: page.getByRole('checkbox', { name: /^Remember me/ }),
    submitButton: main.getByRole('button', { name: 'Login' }),
    captchaTrigger: main.getByRole('button', {
      name: /Prove that you are a robot/,
    }),

    passkeyDialog: dialog,
    passkeyDialogCancelButton: dialog.getByRole('button', { name: 'Cancel' }),
    passkeyDialogUseButton: dialog.getByRole('button', {
      name: 'Use a passkey',
    }),
    passkeyDialogError: dialog.getByRole('alert'),
    passkeyTriggerButton: main.getByRole('button', {
      name: /Sign in with a passkey/,
    }),

    geegloButton: main.getByRole('button', { name: 'Geeglo' }),
    geegloLoadingButton: main.getByRole('button', {
      name: 'Connecting to Geeglo...',
    }),
    githubbButton: main.getByRole('button', { name: 'GitHubb' }),
    oauthMoreButton: main.getByRole('button', { name: 'More options' }),

    forgotPasswordLink: main.getByText('Forgot password?'),
    signupLink: main.getByText('Sign up!'),

    goto: async () => {
      await page.goto('/en/user/login');
    },
  };
};
