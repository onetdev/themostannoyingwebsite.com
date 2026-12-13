'use client';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  FieldDescription,
  FieldGroup,
  Checkbox as FormCheckbox,
} from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { SettingsField } from '@/components/SettingsField';
import { useUserGrantsStore } from '@/stores';

export function UserGrantsSettings() {
  const grant = useUserGrantsStore();
  const t = useTranslations();

  return (
    <Card
      data-testid="user-grants-settings"
      data-track-section="settings:grants"
    >
      <CardHeader>
        <CardTitle>{t('settings.userGrants.title')}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <FieldGroup className="gap-3">
          <SettingsField
            label={t('settings.userGrants.essentialCookies')}
            disabled
          >
            {(id) => (
              <FormCheckbox
                id={id}
                name="essential_cookies"
                checked={grant.cookies.essential}
                disabled
              />
            )}
          </SettingsField>
        </FieldGroup>
        <FieldDescription className="py-2">
          <i>{t('settings.userGrants.permissionDisclaimer')}</i>
        </FieldDescription>
        <FieldGroup className="gap-3">
          <SettingsField
            label={t('settings.userGrants.notificationPermission')}
            value={
              grant.permission.notification
                ? t(`common.state.${grant.permission.notification}`)
                : t('common.state.notSet')
            }
          />
          <SettingsField
            label={t('settings.userGrants.locationPermission')}
            value={
              grant.permission.location
                ? t(`common.state.${grant.permission.location}`)
                : t('common.state.notSet')
            }
          />
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
