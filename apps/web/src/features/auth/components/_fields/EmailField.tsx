import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  Input,
} from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useFormContext } from 'react-hook-form';

interface EmailFieldProps {
  fieldName?: string;
  required?: boolean;
  readOnly?: boolean;
}

export function EmailField({
  fieldName = 'email',
  required,
  readOnly,
}: EmailFieldProps) {
  const t = useTranslations();
  const {
    formState: { errors },
    register,
  } = useFormContext();

  return (
    <Field>
      <FieldLabel htmlFor={fieldName} required={required}>
        {t('common.userField.email')}
      </FieldLabel>
      <FieldContent>
        <Input
          type="email"
          className={readOnly ? 'w-full bg-muted/40' : 'w-full'}
          id={fieldName}
          readOnly={readOnly}
          aria-invalid={!!errors[fieldName]}
          {...register(fieldName)}
        />
        <FieldError errors={[errors[fieldName]]} />
      </FieldContent>
    </Field>
  );
}
