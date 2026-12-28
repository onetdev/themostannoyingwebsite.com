import {
  type LoginStage,
  type LoginStageEvent,
  transitionLoginStage,
} from './login-stage-machine';

describe('login stage machine', () => {
  it('advances from credentials to two-factor only from credentials', () => {
    expect(transitionLoginStage('credentials', 'CREDENTIALS_VALIDATED')).toBe(
      'twoFactor',
    );
    expect(transitionLoginStage('twoFactor', 'CREDENTIALS_VALIDATED')).toBe(
      'twoFactor',
    );
    expect(transitionLoginStage('captcha', 'CREDENTIALS_VALIDATED')).toBe(
      'captcha',
    );
  });

  it('advances from two-factor to captcha only from two-factor', () => {
    expect(transitionLoginStage('twoFactor', 'TWO_FACTOR_VALIDATED')).toBe(
      'captcha',
    );
    expect(transitionLoginStage('credentials', 'TWO_FACTOR_VALIDATED')).toBe(
      'credentials',
    );
    expect(transitionLoginStage('captcha', 'TWO_FACTOR_VALIDATED')).toBe(
      'captcha',
    );
  });

  it('resets to credentials from any stage', () => {
    const stages: LoginStage[] = ['credentials', 'twoFactor', 'captcha'];
    for (const stage of stages) {
      expect(transitionLoginStage(stage, 'RESET')).toBe('credentials');
    }
  });

  it('accepts every event from every stage', () => {
    const stages: LoginStage[] = ['credentials', 'twoFactor', 'captcha'];
    const events: LoginStageEvent[] = [
      'CREDENTIALS_VALIDATED',
      'TWO_FACTOR_VALIDATED',
      'RESET',
    ];

    for (const stage of stages) {
      for (const event of events) {
        expect(() => transitionLoginStage(stage, event)).not.toThrow();
      }
    }
  });
});
