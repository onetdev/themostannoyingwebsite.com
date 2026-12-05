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

describe('UmamiAnalytics', () => {
  beforeEach(() => {
    scriptMock.mockClear();
  });

  afterEach(() => {
    restoreEnv('NEXT_PUBLIC_UMAMI_URL', originalUrl);
    restoreEnv('NEXT_PUBLIC_UMAMI_WEBSITE_ID', originalWebsiteId);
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
});
