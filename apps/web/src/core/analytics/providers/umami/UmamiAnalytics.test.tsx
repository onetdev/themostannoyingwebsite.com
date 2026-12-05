/**
 * @jest-environment jsdom
 */
import { render } from '@testing-library/react';
import Script from 'next/script';

import { UmamiAnalytics } from './UmamiAnalytics';

jest.mock('next/script', () => ({
  __esModule: true,
  default: jest.fn(() => null),
}));

const scriptMock = Script as unknown as jest.Mock;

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

function setNavigatorValue(key: 'globalPrivacyControl', value: unknown): void {
  Object.defineProperty(navigator, key, {
    configurable: true,
    value,
  });
}

describe('UmamiAnalytics', () => {
  let infoSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    scriptMock.mockClear();
    infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {});
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    infoSpy.mockRestore();
    warnSpy.mockRestore();
    restoreEnv('NEXT_PUBLIC_UMAMI_URL', originalUrl);
    restoreEnv('NEXT_PUBLIC_UMAMI_WEBSITE_ID', originalWebsiteId);
    setNavigatorValue('globalPrivacyControl', undefined);
  });

  it('renders the tracker with the self-hosted configuration', () => {
    process.env.NEXT_PUBLIC_UMAMI_URL = 'https://stats.example.com/';
    process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID = 'website-1';

    render(<UmamiAnalytics environment="preview" />);

    expect(scriptMock.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        id: 'umami-analytics',
        src: 'https://stats.example.com/script.js',
        strategy: 'afterInteractive',
        'data-website-id': 'website-1',
        'data-host-url': 'https://stats.example.com',
        'data-performance': 'true',
        'data-exclude-search': 'true',
        'data-exclude-hash': 'true',
        'data-do-not-track': 'true',
        'data-tag': 'preview',
      }),
    );
  });

  it('renders nothing when the website id is missing', () => {
    delete process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;

    const { container } = render(<UmamiAnalytics />);

    expect(scriptMock).not.toHaveBeenCalled();
    expect(container).toBeEmptyDOMElement();
  });

  it('logs why analytics is disabled', () => {
    delete process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;

    render(<UmamiAnalytics />);

    expect(infoSpy).toHaveBeenCalledWith(
      '[analytics] disabled: NEXT_PUBLIC_UMAMI_WEBSITE_ID is not set',
    );
  });

  it('logs the tracking status on mount', () => {
    process.env.NEXT_PUBLIC_UMAMI_URL = 'https://stats.example.com';
    process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID = 'website-1';

    render(<UmamiAnalytics environment="preview" />);

    expect(infoSpy).toHaveBeenCalledWith(
      '[analytics] enabled',
      expect.objectContaining({
        provider: 'umami',
        script: 'https://stats.example.com/script.js',
        websiteId: 'website-1',
        environment: 'preview',
        pageviews: 'enabled',
        customEvents: 'enabled',
        privacyOptOut: false,
      }),
    );
  });

  it('logs a privacy opt-out', () => {
    process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID = 'website-1';
    setNavigatorValue('globalPrivacyControl', true);

    render(<UmamiAnalytics />);

    expect(infoSpy).toHaveBeenCalledWith(
      '[analytics] enabled',
      expect.objectContaining({ privacyOptOut: true }),
    );
    expect(infoSpy).toHaveBeenCalledWith(
      '[analytics] custom events suppressed by globalPrivacyControl/doNotTrack',
    );
  });

  it('logs when the tracker script is ready', () => {
    process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID = 'website-1';

    render(<UmamiAnalytics />);

    const props = scriptMock.mock.calls[0]?.[0] as { onReady?: () => void };
    infoSpy.mockClear();
    props.onReady?.();

    expect(infoSpy).toHaveBeenCalledWith('[analytics] tracker ready');
  });

  it('warns when the tracker script fails to load', () => {
    process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID = 'website-1';

    render(<UmamiAnalytics />);

    const props = scriptMock.mock.calls[0]?.[0] as { onError?: () => void };
    props.onError?.();

    expect(warnSpy).toHaveBeenCalledWith(
      '[analytics] tracker failed to load; it may be blocked by an extension or network policy',
    );
  });
});
