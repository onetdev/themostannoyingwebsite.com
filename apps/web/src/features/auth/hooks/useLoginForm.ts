'use client';

import { toast } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import type { FormEvent } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useZodFormValidator } from '@/hooks/useZodFormValidator';
import { useLogger } from '@/platform/react';
import {
  getOAuthProvider,
  OAUTH_CONNECT_DELAY_MS,
  type OAuthProviderId,
} from '../oauth-providers';
import {
  getLoginFormDataSchema,
  type LoginFormData,
  type User,
} from '../schemas';
import {
  type LoginStage,
  transitionLoginStage,
} from '../state-machine/login-stage';
import type { LoginUseCaseParams } from '../types';
import { useAuthFormError } from './useAuthFormError';
import { useAuthService } from './useAuthService';

export type { LoginStage };

const getDefaultValues = (): LoginFormData => ({
  email: '',
  password: '',
  remember: false,
  otp: '',
  captcha: '',
});

interface UseLoginFormProps {
  onSuccess?: (user: User) => void;
}

export function useLoginForm({ onSuccess }: UseLoginFormProps = {}) {
  const t = useTranslations();
  const logger = useLogger('use-login-form');
  const authService = useAuthService();
  const resolver = useZodFormValidator(getLoginFormDataSchema);
  const methods = useForm<LoginFormData>({
    resolver,
    defaultValues: getDefaultValues(),
  });
  const { getValues, handleSubmit, reset, setError, trigger, watch } = methods;
  const { translate } = useAuthFormError();

  const [stage, setStage] = useState<LoginStage>('credentials');
  const [connectingProvider, setConnectingProvider] =
    useState<OAuthProviderId | null>(null);
  const connectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearConnectTimer = useCallback(() => {
    if (connectTimerRef.current !== null) {
      clearTimeout(connectTimerRef.current);
      connectTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearConnectTimer();
  }, [clearConnectTimer]);

  const handleProviderSelect = useCallback(
    (providerId: OAuthProviderId) => {
      if (connectTimerRef.current !== null) {
        return;
      }

      setConnectingProvider(providerId);
      connectTimerRef.current = setTimeout(() => {
        connectTimerRef.current = null;
        setConnectingProvider(null);
        const provider = getOAuthProvider(providerId);
        const providerName = provider ? t(provider.nameKey) : providerId;
        toast.error(
          t('auth.login.oauth.error', {
            provider: providerName,
          }),
        );
      }, OAUTH_CONNECT_DELAY_MS);
    },
    [t],
  );

  const startOver = useCallback(() => {
    clearConnectTimer();
    setConnectingProvider(null);
    setStage((current) => transitionLoginStage(current, 'RESET'));
    reset(getDefaultValues());
  }, [clearConnectTimer, reset]);

  const emailValue = watch('email');
  const isPasswordVisible =
    stage === 'credentials' && emailValue.trim().length > 0;

  const handleContinue = useCallback(async () => {
    if (stage === 'credentials') {
      const hasEmail = getValues('email').trim().length > 0;
      const isValid = hasEmail
        ? await trigger(['email', 'password'])
        : await trigger('email');
      if (isValid) {
        setStage((current) =>
          transitionLoginStage(current, 'CREDENTIALS_VALIDATED'),
        );
      }
      return;
    }

    if (stage === 'twoFactor') {
      const isValid = await trigger('otp');
      if (isValid) {
        setStage((current) =>
          transitionLoginStage(current, 'TWO_FACTOR_VALIDATED'),
        );
      }
    }
  }, [getValues, stage, trigger]);

  const onSubmit = async (data: LoginFormData) => {
    try {
      const loginPayload: LoginUseCaseParams = {
        email: data.email,
        password: data.password,
        remember: data.remember,
      };

      const result = await authService.login(loginPayload);
      if (result.success) {
        onSuccess?.(result.data);
      } else {
        setError('root', {
          message: translate(result.error?.code),
        });
      }
    } catch (err: unknown) {
      logger.warn('Login failed', err);
      setError('root', { message: (err as Error).message });
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (stage !== 'captcha') {
      event.preventDefault();
      void handleContinue();
      return;
    }

    void handleSubmit(onSubmit)(event);
  };

  return {
    ...methods,
    stage,
    connectingProvider,
    isPasswordVisible,
    onSubmit,
    handleFormSubmit,
    handleContinue,
    handleProviderSelect,
    startOver,
  };
}
