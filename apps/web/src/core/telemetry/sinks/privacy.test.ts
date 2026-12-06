import { hasPrivacyOptOut } from './privacy';

function setNavigatorValue(
  key: 'globalPrivacyControl' | 'doNotTrack',
  value: unknown,
): void {
  Object.defineProperty(navigator, key, {
    configurable: true,
    value,
  });
}

describe('hasPrivacyOptOut', () => {
  afterEach(() => {
    setNavigatorValue('globalPrivacyControl', undefined);
    setNavigatorValue('doNotTrack', undefined);
  });

  it('is false when no signal is present', () => {
    expect(hasPrivacyOptOut()).toBe(false);
  });

  it('honours globalPrivacyControl', () => {
    setNavigatorValue('globalPrivacyControl', true);

    expect(hasPrivacyOptOut()).toBe(true);
  });

  it.each(['1', 'yes'])('honours doNotTrack=%s', (value) => {
    setNavigatorValue('doNotTrack', value);

    expect(hasPrivacyOptOut()).toBe(true);
  });

  it('ignores a disabled DNT value', () => {
    setNavigatorValue('doNotTrack', '0');

    expect(hasPrivacyOptOut()).toBe(false);
  });
});
