'use client';

import { Button, FieldError, LoaderDots, PageHeadline } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { FormProvider } from 'react-hook-form';
import { CaptchaField } from '@/features/captcha/components';
import { usePasswordReminderForm } from '../../hooks';
import { EmailField } from '../_fields';
import { AuthCard } from '../AuthCard';
import { AuthLinkButton } from '../AuthLinkButton';

export function PasswordReminderForm() {
  const t = useTranslations();
  const methods = usePasswordReminderForm({
    onSuccess: () => {},
  });
  const {
    handleSubmit,
    onSubmit,
    formState: { errors, isSubmitting },
  } = methods;

  const isCtaLoading = isSubmitting;
  const isCtaDisabled = isSubmitting;

  return (
    <FormProvider {...methods}>
      <PageHeadline>{t('common.navigation.passwordReminder')}</PageHeadline>
      <AuthCard>
        <section aria-labelledby="password-reminder-form-title">
          <div className="mb-6">
            <h2
              id="password-reminder-form-title"
              className="text-xl font-semibold"
            >
              {t('auth.passwordReminder.title')}
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              {t('auth.passwordReminder.description')}
            </p>
          </div>

          <form
            className="flex flex-col gap-5"
            method="post"
            data-track-form="auth:password-reminder"
            data-track-section="auth:password-reminder"
            onSubmit={handleSubmit(onSubmit)}
          >
            <FieldError errors={[errors.root]} />
            <EmailField />
            <CaptchaField />

            <Button
              role="button"
              type="submit"
              className="mt-2"
              size="lg"
              disabled={isCtaDisabled}
              data-track="auth:password-reminder-submit"
            >
              {isCtaLoading && <LoaderDots />}
              {!isCtaLoading && t('auth.form.passwordReminder.callToAction')}
            </Button>
            <div className="flex flex-wrap gap-2">
              <AuthLinkButton hrefFor="user.login" icon="login">
                {t('auth.common.login')}
              </AuthLinkButton>
              <AuthLinkButton hrefFor="user.signup" icon="userPlus">
                {t('auth.common.lookingForSignup')}
              </AuthLinkButton>
            </div>
          </form>
        </section>
      </AuthCard>
    </FormProvider>
  );
}
