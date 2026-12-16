'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Icon,
  Input,
  Label,
} from '@maw/ui-lib';
import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { Link } from '@/platform/react';

type AccountFieldProps = {
  id: string;
  name: string;
  label: string;
  placeholder: string;
  type?: string;
  className?: string;
};

function AccountField({
  id,
  name,
  label,
  placeholder,
  type = 'text',
  className,
}: AccountFieldProps) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        type={type}
        readOnly
        tabIndex={-1}
        placeholder={placeholder}
      />
    </div>
  );
}

export function AccountDataSettings() {
  const t = useTranslations();

  return (
    <Card data-testid="account-settings" data-track-section="settings:account">
      <CardHeader>
        <CardTitle>{t('settings.account.title')}</CardTitle>
        <CardDescription>{t('settings.account.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="relative overflow-hidden rounded-lg">
          <div
            className="grid gap-4 p-3 opacity-60 blur-[2px] select-none sm:grid-cols-2"
            aria-hidden="true"
            inert
            data-testid="account-fields"
          >
            <AccountField
              id="account-display-name"
              name="display_name"
              label={t('settings.account.displayName')}
              placeholder={t('settings.account.displayNamePlaceholder')}
            />
            <AccountField
              id="account-email"
              name="email"
              type="email"
              label={t('settings.account.email')}
              placeholder={t('settings.account.emailPlaceholder')}
            />
            <AccountField
              id="account-phone"
              name="phone"
              type="tel"
              label={t('settings.account.phone')}
              placeholder={t('settings.account.phonePlaceholder')}
            />
            <AccountField
              id="account-date-of-birth"
              name="date_of_birth"
              label={t('settings.account.dateOfBirth')}
              placeholder={t('settings.account.dateOfBirthPlaceholder')}
            />
            <AccountField
              id="account-shipping-address"
              name="shipping_address"
              label={t('settings.account.shippingAddress')}
              placeholder={t('settings.account.shippingAddressPlaceholder')}
              className="sm:col-span-2"
            />
            <AccountField
              id="account-password"
              name="password"
              type="password"
              label={t('settings.account.password')}
              placeholder={t('settings.account.passwordPlaceholder')}
            />
            <AccountField
              id="account-card-number"
              name="card_number"
              label={t('settings.account.cardNumber')}
              placeholder={t('settings.account.cardNumberPlaceholder')}
            />
          </div>

          <Link
            hrefFor="user.login"
            className="group bg-background/35 focus-visible:ring-ring/50 absolute inset-0 z-10 flex items-center justify-center rounded-lg p-4 text-center backdrop-blur-[3px] outline-none transition-colors focus-visible:ring-[3px]"
            data-track="settings:account:login-link"
          >
            <span className="bg-card/95 border-border flex max-w-xs flex-col items-center gap-2 rounded-lg border px-4 py-3 shadow-sm">
              <span className="bg-muted text-muted-foreground flex size-8 items-center justify-center rounded-full">
                <Icon icon="lock" />
              </span>
              <span className="font-semibold">
                {t('settings.account.lockedTitle')}
              </span>
              <span className="text-primary text-sm group-hover:underline">
                {t('settings.account.lockedAction')}
              </span>
            </span>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
