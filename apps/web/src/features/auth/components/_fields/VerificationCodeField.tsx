'use client';

import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  Input,
} from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useController } from 'react-hook-form';

interface VerificationCodeFieldProps {
  fieldName?: string;
  autoFocus?: boolean;
}

export function VerificationCodeField({
  fieldName = 'otp',
  autoFocus,
}: VerificationCodeFieldProps) {
  const t = useTranslations();
  const { field, fieldState } = useController({ name: fieldName });

  return (
    <Field>
      <FieldLabel htmlFor={fieldName} required>
        {t('auth.login.twoFactor.label')}
      </FieldLabel>
      <FieldContent>
        <Input
          id={fieldName}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder={t('auth.login.twoFactor.placeholder')}
          className="text-center font-mono text-lg tracking-[0.45em]"
          value={typeof field.value === 'string' ? field.value : ''}
          onChange={(event) =>
            field.onChange(event.target.value.replace(/\D/g, '').slice(0, 6))
          }
          onBlur={field.onBlur}
          name={field.name}
          ref={field.ref}
          aria-invalid={fieldState.invalid}
          autoFocus={autoFocus}
        />
        <FieldError errors={[fieldState.error]} />
      </FieldContent>
    </Field>
  );
}
