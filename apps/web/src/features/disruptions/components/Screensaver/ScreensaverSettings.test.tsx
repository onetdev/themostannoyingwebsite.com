/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { on } from '@/platform/events/event-bus';
import { useExperimentPreferencesStore } from '@/stores';
import { ScreensaverSettings } from './ScreensaverSettings';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('ScreensaverSettings', () => {
  beforeEach(() => {
    useExperimentPreferencesStore.getState().setFlag('screensaver', false);
    useExperimentPreferencesStore
      .getState()
      .setScreensaverVariant('bouncingLogo');
    useExperimentPreferencesStore.getState().setScreensaverTimeoutSeconds(30);
  });

  it('shows disabled options behind an explanatory overlay while off', () => {
    render(<ScreensaverSettings />);

    expect(screen.getByTestId('screensaver-settings')).toHaveAttribute(
      'data-enabled',
      'false',
    );
    expect(
      screen.getByTestId('screensaver-disabled-overlay'),
    ).toHaveTextContent('disabledHint');
    expect(screen.getByTestId('screensaver-variant-select')).toBeDisabled();
    expect(screen.getByTestId('screensaver-timeout-select')).toBeDisabled();
    expect(screen.getByTestId('screensaver-preview-button')).toBeDisabled();
  });

  it('enables the options without the overlay while active', () => {
    useExperimentPreferencesStore.getState().setFlag('screensaver', true);

    render(<ScreensaverSettings />);

    expect(screen.getByTestId('screensaver-settings')).toHaveAttribute(
      'data-enabled',
      'true',
    );
    expect(
      screen.queryByTestId('screensaver-disabled-overlay'),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('screensaver-variant-select')).toBeEnabled();
    expect(screen.getByTestId('screensaver-timeout-select')).toBeEnabled();
    expect(screen.getByTestId('screensaver-preview-button')).toBeEnabled();
  });

  it('emits a preview request when Preview now is clicked', async () => {
    useExperimentPreferencesStore.getState().setFlag('screensaver', true);
    const listener = jest.fn();
    const unsubscribe = on('screensaver:preview-requested', listener);

    render(<ScreensaverSettings />);
    fireEvent.click(screen.getByTestId('screensaver-preview-button'));

    await waitFor(() => expect(listener).toHaveBeenCalledTimes(1));
    unsubscribe();
  });
});
