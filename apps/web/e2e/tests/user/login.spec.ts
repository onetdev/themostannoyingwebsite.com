import { expect, test } from '@playwright/test';

import { getLoginPage } from '../../pages/user/LoginPage';
import { setupE2eTestState } from '../../utils/setup';

test.beforeEach(async ({ page }) => {
  await setupE2eTestState(page);
  const loginPage = getLoginPage(page);
  await loginPage.goto();
});

test('user login page loads and its menu item is active', {
  tag: '@smoke',
}, async ({ page }) => {
  const loginPage = getLoginPage(page);
  const personalMenu = page
    .getByRole('banner')
    .getByRole('button', { name: 'Personal' });
  await personalMenu.click();
  await expect(page.getByRole('link', { name: 'Login' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(loginPage.passkeyDialog).toBeHidden();
});

test('passkey prompt stays closed until requested and fails after four seconds', async ({
  page,
}) => {
  const loginPage = getLoginPage(page);

  await page.waitForTimeout(900);
  await expect(loginPage.passkeyDialog).toBeHidden();

  await loginPage.passkeyTriggerButton.click();
  await expect(loginPage.passkeyDialog).toBeVisible();

  await loginPage.passkeyDialogUseButton.click();
  await expect(loginPage.passkeyDialog).toContainText(
    'Verifying your device...',
  );
  await expect(loginPage.passkeyDialogError).toBeVisible({ timeout: 7000 });
  await expect(loginPage.passkeyDialogError).toContainText(
    'Passkey verification failed',
  );

  await loginPage.passkeyDialogCancelButton.click();
  await expect(loginPage.passkeyDialog).toBeHidden();
});

test('user login page shows validation error with an empty email', async ({
  page,
}) => {
  const loginPage = getLoginPage(page);
  await loginPage.submitButton.click();

  await expect(page.getByText('Valid email address is required')).toBeVisible();
});

test('user login form replaces credentials with 2FA and then the captcha', async ({
  page,
}) => {
  const loginPage = getLoginPage(page);

  await expect(loginPage.emailInput).toBeVisible();
  await expect(loginPage.emailInput).toBeEditable();
  await expect(loginPage.passwordInput).toBeHidden();
  await expect(loginPage.otpInput).toBeHidden();

  await loginPage.emailInput.fill('user@example.com');
  await expect(loginPage.passwordInput).toBeVisible();
  await expect(loginPage.rememberMeCheckbox).toBeVisible();

  await loginPage.passwordInput.fill('hunter2');
  await loginPage.submitButton.click();

  await expect(loginPage.passwordInput).toBeHidden();
  await expect(loginPage.emailInput).toBeVisible();
  await expect(loginPage.emailInput).not.toBeEditable();
  await expect(loginPage.emailInput).toHaveValue('user@example.com');
  await expect(loginPage.otpInput).toBeVisible();

  await loginPage.otpInput.fill('123456');
  await loginPage.submitButton.click();

  await expect(loginPage.emailInput).toBeVisible();
  await expect(loginPage.emailInput).not.toBeEditable();
  await expect(loginPage.otpInput).toBeHidden();
  await expect(
    page.getByRole('heading', { name: 'Final check' }),
  ).toBeVisible();
  await expect(loginPage.captchaTrigger).toBeVisible();
});

test('user login page expands more OAuth providers and reports SSO failure with a toast', async ({
  page,
}) => {
  const loginPage = getLoginPage(page);

  await expect(loginPage.geegloButton).toBeVisible();
  await expect(loginPage.githubbButton).toHaveCount(0);

  await loginPage.oauthMoreButton.click();
  await expect(loginPage.githubbButton).toBeVisible();

  await loginPage.geegloButton.click();
  await expect(loginPage.geegloLoadingButton).toBeVisible();
  await expect(loginPage.geegloLoadingButton).toBeDisabled();
  await expect(
    page.getByText('Geeglo sign-in failed. Please try again later.'),
  ).toBeVisible({ timeout: 5000 });
  await expect(loginPage.geegloButton).toBeVisible();
  await expect(loginPage.emailInput).toBeVisible();
  await expect(loginPage.otpInput).toBeHidden();
});

test('user form appears above passwordless options on small screens', async ({
  page,
}) => {
  const loginPage = getLoginPage(page);
  await page.setViewportSize({ width: 390, height: 844 });

  const emailBox = await loginPage.emailInput.boundingBox();
  const passkeyBox = await loginPage.passkeyTriggerButton.boundingBox();

  expect(emailBox).not.toBeNull();
  expect(passkeyBox).not.toBeNull();
  if (!emailBox || !passkeyBox) {
    throw new Error('Unable to measure the login column boxes');
  }

  expect(emailBox.y).toBeLessThan(passkeyBox.y);
});

test('user login page links to password reminder and signup', async ({
  page,
}) => {
  const loginPage = getLoginPage(page);

  await loginPage.forgotPasswordLink.click();
  await expect(page).toHaveURL(/\/en\/user\/password-reminder\/.*/);

  await page.goBack();

  await loginPage.signupLink.click();
  await expect(page).toHaveURL(/\/en\/user\/signup\/.*/);
});
