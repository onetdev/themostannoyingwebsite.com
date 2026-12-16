'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FieldDescription,
  FieldGroup,
  Separator,
} from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { SettingsField } from '@/components/SettingsField';
import { useUserGrantsStore } from '@/stores';
import { ResetLocalData } from './ResetLocalData';

export function PrivacyDataSettings() {
  const grant = useUserGrantsStore();
  const t = useTranslations();

  const notificationStatus = grant.permission.notification
    ? t(`common.state.${grant.permission.notification}`)
    : t('common.state.notSet');
  const locationStatus = grant.permission.location
    ? t(`common.state.${grant.permission.location}`)
    : t('common.state.notSet');

  return (
    <Card data-testid="privacy-settings" data-track-section="settings:privacy">
      <CardHeader>
        <CardTitle>{t('settings.privacy.title')}</CardTitle>
        <CardDescription>{t('settings.privacy.description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">
            {t('settings.privacy.localData.title')}
          </h3>
          <p className="text-muted-foreground text-sm">
            {t('settings.privacy.localData.description')}
          </p>
          <div className="pt-1">
            <ResetLocalData />
          </div>
        </section>

        <Separator />

        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">
            {t('settings.privacy.browser.title')}
          </h3>
          <FieldDescription>
            {t('settings.privacy.browser.description')}
          </FieldDescription>
          <FieldGroup className="gap-3">
            <SettingsField
              label={t('settings.privacy.browser.notification')}
              value={notificationStatus}
            />
            <SettingsField
              label={t('settings.privacy.browser.location')}
              value={locationStatus}
            />
          </FieldGroup>
        </section>
      </CardContent>
    </Card>
  );
}
