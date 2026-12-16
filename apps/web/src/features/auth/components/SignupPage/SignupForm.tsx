'use client';

import { Button, FieldError, LoaderDots, PageHeadline } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { FormProvider } from 'react-hook-form';
import { CaptchaField } from '@/features/captcha/components';
import { useNavigationProvider } from '@/platform/react';
import { useSignupForm } from '../../hooks';
import {
  ConsentChildSoulField,
  ConsentNewsletterField,
  ConsentPrivacyPolicyField,
  ConsentTermsOfUseField,
  CountryField,
  DateOfBirthField,
  EmailField,
  FirstNameField,
  GenderField,
  LastNameField,
  NicknameField,
  PasswordConfirmationField,
  PasswordCreateField,
  PhoneNumberField,
  UsernameField,
} from '../_fields';
import { AuthCard } from '../AuthCard';
import { AuthLinkButton } from '../AuthLinkButton';

export function SignupForm() {
  const t = useTranslations();
  const { replace } = useNavigationProvider();
  const methods = useSignupForm({
    onSuccess: () => replace('user.profile'),
  });
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    onSubmit,
  } = methods;

  const isCtaLoading = isSubmitting;
  const isCtaDisabled = isSubmitting;

  return (
    <FormProvider {...methods}>
      <PageHeadline>{t('common.navigation.signup')}</PageHeadline>
      <AuthCard className="lg:p-10">
        <section aria-labelledby="signup-form-title">
          <div className="mb-6">
            <h2 id="signup-form-title" className="text-xl font-semibold">
              {t('auth.signup.title')}
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              {t('auth.signup.description')}
            </p>
          </div>

          <form
            className="flex flex-col gap-5"
            method="post"
            data-track-form="auth:signup"
            data-track-section="auth:signup"
            onSubmit={handleSubmit(onSubmit)}
          >
            <FieldError errors={[errors.root]} />
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] lg:gap-0">
              <div className="flex flex-col gap-4 lg:pr-10">
                <div className="flex flex-row gap-5">
                  <div className="grow">
                    <FirstNameField required />
                  </div>
                  <div className="grow">
                    <LastNameField required />
                  </div>
                </div>
                <NicknameField />
                <UsernameField required />
                <EmailField required />
                <PasswordCreateField required />
                <PasswordConfirmationField required />
                <DateOfBirthField />
                <GenderField />
              </div>

              <div
                className="bg-border hidden h-full w-px lg:block"
                aria-hidden="true"
              />

              <div className="flex flex-col gap-5 lg:pl-10">
                <PhoneNumberField />
                <CountryField required />
                <ConsentNewsletterField />
                <ConsentPrivacyPolicyField required />
                <ConsentTermsOfUseField required />
                <ConsentChildSoulField required />
                <CaptchaField />

                <Button
                  role="button"
                  type="submit"
                  className="mt-2"
                  size="lg"
                  disabled={isCtaDisabled}
                  data-track="auth:signup-submit"
                >
                  {isCtaLoading && <LoaderDots />}
                  {!isCtaLoading && t('auth.form.signup.callToAction')}
                </Button>
                <div className="flex flex-wrap gap-2">
                  <AuthLinkButton hrefFor="user.password-reminder" icon="key">
                    {t('auth.common.forgotPassword')}
                  </AuthLinkButton>
                  <AuthLinkButton hrefFor="user.login" icon="login">
                    {t('auth.common.login')}
                  </AuthLinkButton>
                </div>
              </div>
            </div>
          </form>
        </section>
      </AuthCard>
    </FormProvider>
  );
}
