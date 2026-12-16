/**
 * @jest-environment jsdom
 */
import { toast } from '@maw/ui-lib';
import { act, renderHook, waitFor } from '@testing-library/react';
import { OAUTH_CONNECT_DELAY_MS } from '../oauth-providers';
import type { User } from '../schemas';
import { useAuthService } from './useAuthService';
import { useLoginForm } from './useLoginForm';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

jest.mock('@maw/ui-lib', () => ({
  toast: { error: jest.fn() },
}));

jest.mock('@/platform/react', () => ({
  useLogger: () => ({ warn: jest.fn() }),
}));

jest.mock('./useAuthService', () => ({
  useAuthService: jest.fn(),
}));

const mockedUseAuthService = jest.mocked(useAuthService);
const mockedToastError = jest.mocked(toast.error);
const login = jest.fn();

const user: User = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'user@example.com',
  firstName: 'Test',
  lastName: 'User',
  username: 'testuser',
  consentNewsletter: false,
  consentPrivacyPolicy: true,
  consentTermsOfUse: true,
  countryCode: 'US',
};

function mockAuthService() {
  mockedUseAuthService.mockReturnValue({
    login,
  } as unknown as ReturnType<typeof useAuthService>);
}

function renderLoginFormHook(props: Parameters<typeof useLoginForm>[0] = {}) {
  return renderHook(() => {
    const form = useLoginForm(props);
    // Reading `errors` subscribes RHF's formState proxy in this hook-only test.
    const errors = form.formState.errors;
    return { ...form, observedErrors: errors };
  });
}

describe('useLoginForm', () => {
  beforeEach(() => {
    login.mockReset();
    mockedToastError.mockReset();
    mockAuthService();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('starts with only the email step unlocked', () => {
    const { result } = renderLoginFormHook();

    expect(result.current.stage).toBe('credentials');
    expect(result.current.isPasswordVisible).toBe(false);
  });

  it('shows the password only once the email is populated', async () => {
    const { result } = renderLoginFormHook();

    act(() => {
      result.current.setValue('email', 'user@example.com');
    });
    await waitFor(() => {
      expect(result.current.isPasswordVisible).toBe(true);
    });

    act(() => {
      result.current.setValue('email', '');
    });
    await waitFor(() => {
      expect(result.current.isPasswordVisible).toBe(false);
    });
  });

  it('moves from credentials to two-factor only after valid email and password', async () => {
    const { result } = renderLoginFormHook();

    await act(async () => {
      await result.current.handleContinue();
    });
    expect(result.current.stage).toBe('credentials');

    await act(async () => {
      result.current.setValue('email', 'user@example.com');
      await result.current.handleContinue();
    });
    expect(result.current.stage).toBe('credentials');

    await act(async () => {
      result.current.setValue('password', 'hunter2');
      await result.current.handleContinue();
    });
    expect(result.current.stage).toBe('twoFactor');
  });

  it('replaces two-factor with the captcha only after a 6-digit code', async () => {
    const { result } = renderLoginFormHook();

    await act(async () => {
      result.current.setValue('email', 'user@example.com');
      result.current.setValue('password', 'hunter2');
      await result.current.handleContinue();
    });
    expect(result.current.stage).toBe('twoFactor');

    await act(async () => {
      result.current.setValue('otp', '12345');
      await result.current.handleContinue();
    });
    expect(result.current.stage).toBe('twoFactor');

    await act(async () => {
      result.current.setValue('otp', '123456');
      await result.current.handleContinue();
    });
    expect(result.current.stage).toBe('captcha');

    await act(async () => {
      result.current.setValue('captcha', 'true');
    });
    let isValid = false;
    await act(async () => {
      isValid = await result.current.trigger();
    });
    expect(isValid).toBe(true);
  });

  it('shows a connecting state for SSO and then reports an error toast', async () => {
    jest.useFakeTimers();
    const { result } = renderLoginFormHook();

    act(() => {
      result.current.handleProviderSelect('geeglo');
    });
    expect(result.current.connectingProvider).toBe('geeglo');
    expect(result.current.stage).toBe('credentials');

    act(() => {
      jest.advanceTimersByTime(OAUTH_CONNECT_DELAY_MS);
    });
    expect(result.current.connectingProvider).toBeNull();
    expect(result.current.stage).toBe('credentials');
    expect(mockedToastError).toHaveBeenCalledWith('auth.login.oauth.error');
  });

  it('submits via the auth service and reports success', async () => {
    login.mockResolvedValue({ success: true, data: user });
    const onSuccess = jest.fn();
    const { result } = renderLoginFormHook({ onSuccess });

    await act(async () => {
      await result.current.onSubmit({
        email: 'user@example.com',
        password: 'hunter2',
        remember: true,
        otp: '123456',
        captcha: 'true',
      });
    });

    expect(login).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'hunter2',
      remember: true,
    });
    expect(onSuccess).toHaveBeenCalledWith(user);
  });

  it('shows the translated error when authentication fails', async () => {
    login.mockResolvedValue({
      success: false,
      error: { code: 'UNKNOWN_ERROR' },
    });
    const { result } = renderLoginFormHook();

    await act(async () => {
      await result.current.onSubmit({
        email: 'user@example.com',
        password: 'hunter2',
        remember: false,
        otp: '123456',
        captcha: 'true',
      });
    });

    await waitFor(() => {
      expect(result.current.observedErrors.root?.message).toBe('unknownError');
    });
  });

  it('resets back to the credentials step when starting over', async () => {
    login.mockResolvedValue({
      success: false,
      error: { code: 'UNKNOWN_ERROR' },
    });
    const { result } = renderLoginFormHook();

    await act(async () => {
      await result.current.onSubmit({
        email: 'user@example.com',
        password: 'hunter2',
        remember: false,
        otp: '123456',
        captcha: 'true',
      });
    });
    await waitFor(() => {
      expect(result.current.observedErrors.root).toBeDefined();
    });

    act(() => {
      result.current.startOver();
    });

    expect(result.current.stage).toBe('credentials');
    expect(result.current.getValues()).toMatchObject({
      email: '',
      password: '',
      otp: '',
    });
    expect(result.current.observedErrors.root).toBeUndefined();
  });
});
