import {
  DEFAULT_UMAMI_URL,
  getUmamiScriptSrc,
  getUmamiUrl,
  getUmamiWebsiteId,
  isUmamiConfigured,
} from './config';

const originalUrl = process.env.NEXT_PUBLIC_UMAMI_URL;
const originalWebsiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;

function restoreEnv(
  key: 'NEXT_PUBLIC_UMAMI_URL' | 'NEXT_PUBLIC_UMAMI_WEBSITE_ID',
  value: string | undefined,
): void {
  if (value === undefined) {
    delete process.env[key];
    return;
  }

  process.env[key] = value;
}

describe('umami config', () => {
  afterEach(() => {
    restoreEnv('NEXT_PUBLIC_UMAMI_URL', originalUrl);
    restoreEnv('NEXT_PUBLIC_UMAMI_WEBSITE_ID', originalWebsiteId);
  });

  it('falls back to the project instance when no URL is configured', () => {
    delete process.env.NEXT_PUBLIC_UMAMI_URL;

    expect(getUmamiUrl()).toBe(DEFAULT_UMAMI_URL);
    expect(getUmamiScriptSrc()).toBe(`${DEFAULT_UMAMI_URL}/script.js`);
  });

  it('trims and normalises the configured URL', () => {
    process.env.NEXT_PUBLIC_UMAMI_URL = ' https://stats.example.com/ ';

    expect(getUmamiUrl()).toBe('https://stats.example.com');
    expect(getUmamiScriptSrc()).toBe('https://stats.example.com/script.js');
  });

  it('treats a blank website id as not configured', () => {
    process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID = '   ';

    expect(getUmamiWebsiteId()).toBeUndefined();
    expect(isUmamiConfigured()).toBe(false);
  });

  it('trims the configured website id', () => {
    process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID = ' website-1 ';

    expect(getUmamiWebsiteId()).toBe('website-1');
    expect(isUmamiConfigured()).toBe(true);
  });
});
