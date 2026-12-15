'use client';

import {
  Button,
  buttonVariants,
  FieldError,
  Icon,
  LoaderDots,
} from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { FormProvider } from 'react-hook-form';
import { CaptchaField } from '@/features/captcha/components';
import { Link } from '@/platform/react';
import type { LoginStage, useLoginForm } from '../../hooks';
import {
  EmailField,
  PasswordField,
  RememberMeField,
  VerificationCodeField,
} from '../_fields';
import { AnimatedReveal } from './AnimatedReveal';

const STAGE_COPY_KEYS = {
  credentials: {
    title: 'auth.login.credentials.title',
    description: 'auth.login.credentials.description',
  },
  twoFactor: {
    title: 'auth.login.twoFactor.title',
    description: 'auth.login.twoFactor.description',
  },
  captcha: {
    title: 'auth.login.captcha.title',
    description: 'auth.login.captcha.description',
  },
} as const;

interface LoginFormHeaderProps {
  stage: LoginStage;
}

function LoginFormHeader({ stage }: LoginFormHeaderProps) {
  const t = useTranslations();
  const copy = STAGE_COPY_KEYS[stage];

  return (
    <div className="mb-6">
      <h2 id="login-form-title" className="text-xl font-semibold">
        {t(copy.title)}
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">
        {t(copy.description)}
      </p>
    </div>
  );
}

function LoginLinks() {
  const t = useTranslations();

  return (
    <div className="flex flex-wrap gap-2">
      <Link
        hrefFor="user.password-reminder"
        prefetch={false}
        data-slot="button"
        className={buttonVariants({ variant: 'outline', size: 'sm' })}
      >
        <Icon icon="key" aria-hidden="true" />
        {t('auth.common.forgotPassword')}
      </Link>
      <Link
        hrefFor="user.signup"
        prefetch={false}
        data-slot="button"
        className={buttonVariants({ variant: 'outline', size: 'sm' })}
      >
        <Icon icon="userPlus" aria-hidden="true" />
        {t('auth.common.lookingForSignup')}
      </Link>
    </div>
  );
}

interface LoginFormProps {
  form: ReturnType<typeof useLoginForm>;
}

export function LoginForm({ form }: LoginFormProps) {
  const t = useTranslations();
  const {
    handleFormSubmit,
    isPasswordVisible,
    stage,
    startOver,
    formState: { errors, isSubmitting },
  } = form;

  const showCredentials = stage === 'credentials';
  const showTwoFactor = stage === 'twoFactor';
  const showCaptcha = stage === 'captcha';
  const hasRootError = Boolean(errors.root);

  return (
    <FormProvider {...form}>
      <section
        aria-labelledby="login-form-title"
        className="order-1 flex flex-col lg:order-3 lg:pl-10"
        data-track-section="auth:login"
      >
        <LoginFormHeader stage={stage} />

        <form
          className="flex flex-col gap-5"
          method="post"
          noValidate
          data-track-form="auth:login"
          data-track-section="auth:login"
          onSubmit={handleFormSubmit}
        >
          {hasRootError && (
            <div className="flex flex-col items-start gap-3">
              <FieldError errors={[errors.root]} />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={startOver}
                data-track="auth:login-start-over"
              >
                {t('auth.form.login.startOver')}
              </Button>
            </div>
          )}

          <EmailField readOnly={!showCredentials} />

          {showCredentials && isPasswordVisible && (
            <AnimatedReveal>
              <PasswordField />
              <RememberMeField fieldName="remember" />
            </AnimatedReveal>
          )}

          {showTwoFactor && (
            <AnimatedReveal>
              <VerificationCodeField autoFocus />
            </AnimatedReveal>
          )}

          {showCaptcha && (
            <AnimatedReveal>
              <CaptchaField />
            </AnimatedReveal>
          )}

          <Button
            type="submit"
            className="mt-2"
            size="lg"
            disabled={isSubmitting}
            data-track="auth:login-submit"
          >
            {isSubmitting ? <LoaderDots /> : t('auth.form.login.callToAction')}
          </Button>

          <LoginLinks />
        </form>
      </section>
    </FormProvider>
  );
}
