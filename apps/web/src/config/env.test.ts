import { DEFAULT_BASE_URL } from '@maw/content-sdk/constants';
import { DEFAULT_UMAMI_URL, parseEnv } from './env';

describe('parseEnv', () => {
  it('falls back to the production Content API URL', () => {
    expect(parseEnv({}).contentApiBaseUrl).toBe(DEFAULT_BASE_URL);
  });

  it('treats blank and whitespace Content API URLs as unset', () => {
    expect(parseEnv({ NEXT_PUBLIC_API_URL: '' }).contentApiBaseUrl).toBe(
      DEFAULT_BASE_URL,
    );
    expect(parseEnv({ NEXT_PUBLIC_API_URL: '   ' }).contentApiBaseUrl).toBe(
      DEFAULT_BASE_URL,
    );
  });

  it('trims and normalizes a configured Content API URL', () => {
    expect(
      parseEnv({
        NEXT_PUBLIC_API_URL: ' https://api.example.com/// ',
      }).contentApiBaseUrl,
    ).toBe('https://api.example.com');
  });

  it('derives environment booleans', () => {
    expect(parseEnv({ NODE_ENV: 'production' }).isProduction).toBe(true);
    expect(parseEnv({ NODE_ENV: 'development' }).isDevelopment).toBe(true);
    expect(parseEnv({}).isDevelopment).toBe(true);
  });

  it('normalizes Umami configuration', () => {
    expect(parseEnv({}).umami.url).toBe(DEFAULT_UMAMI_URL);
    expect(
      parseEnv({
        NEXT_PUBLIC_UMAMI_URL: ' https://stats.example.com/ ',
      }).umami.url,
    ).toBe('https://stats.example.com');
    expect(
      parseEnv({ NEXT_PUBLIC_UMAMI_WEBSITE_ID: ' website-1 ' }).umami.websiteId,
    ).toBe('website-1');
    expect(
      parseEnv({ NEXT_PUBLIC_UMAMI_WEBSITE_ID: '   ' }).umami.websiteId,
    ).toBeUndefined();
  });

  it('parses telemetry and Sentry flags', () => {
    const environment = parseEnv({
      NEXT_PUBLIC_TELEMETRY_CONSOLE: 'true',
      NEXT_PUBLIC_TELEMETRY_DISABLED: 'true',
      NEXT_PUBLIC_SENTRY_CLIENT_DSN: 'https://key@sentry.example.com/1',
      NEXT_PUBLIC_SENTRY_ENABLED: 'false',
    });

    expect(environment.telemetry.console).toBe(true);
    expect(environment.telemetry.disabled).toBe(true);
    expect(environment.sentry.dsn).toBe('https://key@sentry.example.com/1');
    expect(environment.sentry.enabled).toBe(false);
  });

  it('keeps Sentry enabled by default', () => {
    expect(parseEnv({}).sentry.enabled).toBe(true);
  });
});
