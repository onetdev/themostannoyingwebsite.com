import { getNextTheme } from './get-next-theme';

describe('getNextTheme', () => {
  it('cycles system -> light -> dark -> system', () => {
    expect(getNextTheme(undefined)).toBe('light');
    expect(getNextTheme('system')).toBe('light');
    expect(getNextTheme('light')).toBe('dark');
    expect(getNextTheme('dark')).toBe('system');
  });
});
