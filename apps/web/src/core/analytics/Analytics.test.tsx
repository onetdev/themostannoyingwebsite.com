/**
 * @jest-environment jsdom
 */
import { render, screen } from '@testing-library/react';

import { Analytics } from './Analytics';

jest.mock('@/core/config', () => ({
  __esModule: true,
  default: { deploymentMeta: { environment: 'preview' } },
}));

jest.mock('./providers/umami/UmamiAnalytics', () => ({
  UmamiAnalytics: ({ environment }: { environment?: string }) => (
    <div data-testid="analytics-provider">{environment}</div>
  ),
}));

describe('Analytics', () => {
  it('delegates to the configured provider with the deployment environment', () => {
    render(<Analytics />);

    expect(screen.getByTestId('analytics-provider')).toHaveTextContent(
      'preview',
    );
  });
});
