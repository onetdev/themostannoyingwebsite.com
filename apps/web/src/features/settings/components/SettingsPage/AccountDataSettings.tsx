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
import { useTranslations } from 'next-intl';
import { Link } from '@/platform/react';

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
            className="flex flex-col gap-4 p-3 opacity-60 blur-[2px] select-none"
            aria-hidden="true"
            inert
            data-testid="account-fields"
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="account-display-name">
                {t('settings.account.displayName')}
              </Label>
              <Input
                id="account-display-name"
                name="display_name"
                readOnly
                tabIndex={-1}
                placeholder={t('settings.account.displayNamePlaceholder')}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="account-email">
                {t('settings.account.email')}
              </Label>
              <Input
                id="account-email"
                name="email"
                type="email"
                readOnly
                tabIndex={-1}
                placeholder={t('settings.account.emailPlaceholder')}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="account-password">
                {t('settings.account.password')}
              </Label>
              <Input
                id="account-password"
                name="password"
                type="password"
                readOnly
                tabIndex={-1}
                placeholder={t('settings.account.passwordPlaceholder')}
              />
            </div>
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
