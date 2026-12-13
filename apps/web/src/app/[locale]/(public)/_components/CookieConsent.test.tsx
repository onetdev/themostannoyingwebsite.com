/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { CookieConsent } from './CookieConsent';

const mockSetReviewCompleted = jest.fn();
let mockReviewCompleted = false;

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

jest.mock('@/platform/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

jest.mock('@/stores', () => ({
  useUserGrantsStore: (
    selector: (state: {
      reviewCompleted: boolean;
      setReviewCompleted: (value: boolean) => void;
    }) => unknown,
  ) =>
    selector({
      reviewCompleted: mockReviewCompleted,
      setReviewCompleted: mockSetReviewCompleted,
    }),
}));

describe('CookieConsent', () => {
  beforeEach(() => {
    mockReviewCompleted = false;
    mockSetReviewCompleted.mockClear();
  });

  it('links to the privacy policy and settings and acknowledges the notice', () => {
    render(<CookieConsent />);

    expect(
      screen.getByRole('link', { name: 'common.navigation.privacyPolicy' }),
    ).toHaveAttribute('href', '/privacy-policy');
    expect(
      screen.getByRole('link', { name: 'common.navigation.settings' }),
    ).toHaveAttribute('href', '/settings');

    fireEvent.click(screen.getByRole('button', { name: 'common.action.ok' }));

    expect(mockSetReviewCompleted).toHaveBeenCalledWith(true);
  });

  it('stays hidden once the notice is acknowledged', () => {
    mockReviewCompleted = true;

    render(<CookieConsent />);

    expect(
      screen.queryByText('common.app.cookieConsent'),
    ).not.toBeInTheDocument();
  });
});
