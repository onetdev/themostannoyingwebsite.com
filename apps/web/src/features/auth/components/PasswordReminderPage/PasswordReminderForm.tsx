'use client';

import { Button, FieldError, LoaderDots, PageHeadline } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { FormProvider } from 'react-hook-form';
import { CaptchaField } from '@/features/captcha/components';
import { Link } from '@/platform/react';
import { usePasswordReminderForm } from '../../hooks';
import { EmailField } from '../_fields';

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
          className="mt-10"
          size="lg"
          disabled={isCtaDisabled}
        >
          {isCtaLoading && <LoaderDots />}
          {!isCtaLoading && t('auth.form.passwordReminder.callToAction')}
        </Button>
        <div className="flex justify-between">
          <Link hrefFor="user.login" prefetch={false}>
            {t('auth.common.login')}
          </Link>
          <Link hrefFor="user.signup" prefetch={false}>
            {t('auth.common.signup')}
          </Link>
        </div>
      </form>
    </FormProvider>
  );
}
