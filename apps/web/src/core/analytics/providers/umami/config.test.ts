import { parseEnv } from '@/config/env';
import {
  DEFAULT_UMAMI_URL,
  getUmamiScriptSrc,
  getUmamiUrl,
  getUmamiWebsiteId,
  isUmamiConfigured,
} from './config';

function environmentWith(overrides: Record<string, string | undefined>) {
  return parseEnv({ NODE_ENV: 'test', ...overrides });
}

describe('umami config', () => {
  it('falls back to the project instance when no URL is configured', () => {
    const environment = environmentWith({});

    expect(getUmamiUrl(environment)).toBe(DEFAULT_UMAMI_URL);
    expect(getUmamiScriptSrc(environment)).toBe(
      `${DEFAULT_UMAMI_URL}/script.js`,
    );
  });

  it('trims and normalises the configured URL', () => {
    const environment = environmentWith({
      NEXT_PUBLIC_UMAMI_URL: ' https://stats.example.com/ ',
    });

    expect(getUmamiUrl(environment)).toBe('https://stats.example.com');
    expect(getUmamiScriptSrc(environment)).toBe(
      'https://stats.example.com/script.js',
    );
  });

  it('treats a blank website id as not configured', () => {
    const environment = environmentWith({
      NEXT_PUBLIC_UMAMI_WEBSITE_ID: '   ',
    });

    expect(getUmamiWebsiteId(environment)).toBeUndefined();
    expect(isUmamiConfigured(environment)).toBe(false);
  });

  it('trims the configured website id', () => {
    const environment = environmentWith({
      NEXT_PUBLIC_UMAMI_WEBSITE_ID: ' website-1 ',
    });

    expect(getUmamiWebsiteId(environment)).toBe('website-1');
    expect(isUmamiConfigured(environment)).toBe(true);
  });
});
