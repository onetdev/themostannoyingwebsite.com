/**
 * Explicit phase machine for the multi-step login form.
 *
 * `credentials` -> `twoFactor` -> `captcha` only moves forward when the
 * current step validates; `RESET` returns to the initial step at any time.
 */
export type LoginStage = 'credentials' | 'twoFactor' | 'captcha';

export type LoginStageEvent =
  'CREDENTIALS_VALIDATED' | 'TWO_FACTOR_VALIDATED' | 'RESET';

export function transitionLoginStage(
  stage: LoginStage,
  event: LoginStageEvent,
): LoginStage {
  switch (event) {
    case 'CREDENTIALS_VALIDATED':
      return stage === 'credentials' ? 'twoFactor' : stage;
    case 'TWO_FACTOR_VALIDATED':
      return stage === 'twoFactor' ? 'captcha' : stage;
    case 'RESET':
      return 'credentials';
  }
}
