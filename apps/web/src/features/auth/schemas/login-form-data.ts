import * as z from 'zod';

export function getLoginFormDataSchema(t: ZodTranslator) {
  const required = t('common.validation.error.required');
  const emailSchema = z.email({
    message: t('common.validation.error.emailInvalid'),
  });

  return z
    .object({
      email: z.string(),
      password: z.string(),
      remember: z.boolean(),
      otp: z.string(),
      captcha: z.string(),
    })
    .superRefine((data, ctx) => {
      if (!emailSchema.safeParse(data.email).success) {
        ctx.addIssue({
          code: 'custom',
          path: ['email'],
          message: t('common.validation.error.emailInvalid'),
        });
      }

      if (data.password.length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['password'],
          message: required,
        });
      }

      if (!/^\d{6}$/.test(data.otp)) {
        ctx.addIssue({
          code: 'custom',
          path: ['otp'],
          message: t('auth.form.login.otpInvalid'),
        });
      }

      if (data.captcha.length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['captcha'],
          message: t('common.validation.error.captchaRequired'),
        });
      }
    });
}

export type LoginFormData = z.infer<ReturnType<typeof getLoginFormDataSchema>>;
