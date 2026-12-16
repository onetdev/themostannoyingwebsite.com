/**
 * @jest-environment jsdom
 */
import { render } from '@testing-library/react';
import Script from 'next/script';
import { parseEnv } from '@/config/env';

import { UmamiAnalytics } from './UmamiAnalytics';

jest.mock('next/script', () => ({
  __esModule: true,
  default: jest.fn(() => null),
}));

const scriptMock = Script as unknown as jest.Mock;

function environmentWith(overrides: Record<string, string | undefined> = {}) {
  return parseEnv({ NODE_ENV: 'test', ...overrides });
}

function configuredEnvironment(
  overrides: Record<string, string | undefined> = {},
) {
  return environmentWith({
    NEXT_PUBLIC_UMAMI_URL: 'https://stats.example.com/',
    NEXT_PUBLIC_UMAMI_WEBSITE_ID: 'website-1',
    ...overrides,
  });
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
    setNavigatorValue('globalPrivacyControl', undefined);
  });

  it('renders the tracker with the self-hosted configuration', () => {
    render(
      <UmamiAnalytics
        environment="preview"
        runtimeEnvironment={configuredEnvironment()}
      />,
    );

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
    const environment = environmentWith({
      NEXT_PUBLIC_UMAMI_URL: 'https://stats.example.com',
    });

    const { container } = render(
      <UmamiAnalytics runtimeEnvironment={environment} />,
    );

    expect(scriptMock).not.toHaveBeenCalled();
    expect(container).toBeEmptyDOMElement();
  });

  it('logs why analytics is disabled', () => {
    render(<UmamiAnalytics runtimeEnvironment={environmentWith()} />);

    expect(infoSpy).toHaveBeenCalledWith(
      '[analytics] disabled: NEXT_PUBLIC_UMAMI_WEBSITE_ID is not set',
    );
  });

  it('logs the tracking status on mount', () => {
    render(
      <UmamiAnalytics
        environment="preview"
        runtimeEnvironment={configuredEnvironment()}
      />,
    );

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
    setNavigatorValue('globalPrivacyControl', true);

    render(<UmamiAnalytics runtimeEnvironment={configuredEnvironment()} />);

    expect(infoSpy).toHaveBeenCalledWith(
      '[analytics] enabled',
      expect.objectContaining({ privacyOptOut: true }),
    );
    expect(infoSpy).toHaveBeenCalledWith(
      '[analytics] custom events suppressed by globalPrivacyControl/doNotTrack',
    );
  });

  it('logs when the tracker script is ready', () => {
    render(<UmamiAnalytics runtimeEnvironment={configuredEnvironment()} />);

    const props = scriptMock.mock.calls[0]?.[0] as { onReady?: () => void };
    infoSpy.mockClear();
    props.onReady?.();

    expect(infoSpy).toHaveBeenCalledWith('[analytics] tracker ready');
  });

  it('warns when the tracker script fails to load', () => {
    render(<UmamiAnalytics runtimeEnvironment={configuredEnvironment()} />);

    const props = scriptMock.mock.calls[0]?.[0] as { onError?: () => void };
    props.onError?.();

    expect(warnSpy).toHaveBeenCalledWith(
      '[analytics] tracker failed to load; it may be blocked by an extension or network policy',
    );
  });
});
