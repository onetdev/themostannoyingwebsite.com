'use client';

import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  FieldContent,
  FieldGroup,
  FieldLabel,
  Switch as FormSwitch,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  ThemeSelect,
} from '@maw/ui-lib';
import { cn } from 'cn';
import { useLocale, useTranslations } from 'next-intl';
import type { PropsWithChildren } from 'react';
import { SettingsField } from '@/components/SettingsField';
import { useLanguageSwitcher, useThemeSwitcher } from '@/hooks';
import { useRuntimeStore, useUserPreferencesStore } from '@/stores';

function PreferenceSection({
  children,
  title,
}: PropsWithChildren<{ title: string }>) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

export function UserPreferences() {
  const preference = useUserPreferencesStore();
  const { onLanguageChange, onOpenChange, languages } = useLanguageSwitcher(
    'settings:preferences',
  );
  const themeSwitcher = useThemeSwitcher('settings:preferences');
  const runtime = useRuntimeStore();
  const t = useTranslations();
  const tHotkeys = useTranslations('hotkeys.settings');
  const locale = useLocale();

  const hotkeysDisabled = !preference.hotkeysEnabled;
  const reducedMotionValue = runtime.systemReducedMotion
    ? t('settings.userPreferences.reducedMotionValueOn')
    : t('settings.userPreferences.reducedMotionValueOff');

  return (
    <Card
      data-testid="preferences-settings"
      data-track-section="settings:preferences"
    >
      <CardHeader>
        <CardTitle>{t('settings.userPreferences.title')}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <PreferenceSection title={t('settings.userPreferences.appearance')}>
          <Field orientation="vertical" className="gap-2">
            <FieldLabel className="text-sm font-normal">
              {t('common.language.label')}
            </FieldLabel>
            <FieldContent>
              <Select
                items={languages.map((lang) => ({
                  value: lang.locale,
                  label: `${lang.label}\u00A0${lang.flag}`,
                }))}
                value={locale}
                onValueChange={onLanguageChange}
                onOpenChange={onOpenChange}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent data-track-section="settings:preferences">
                  {languages.map((lang) => (
                    <SelectItem key={lang.locale} value={lang.locale}>
                      {lang.label} &nbsp; {lang.flag}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FieldContent>
          </Field>

          <Field orientation="vertical" className="gap-2">
            <FieldLabel className="text-sm font-normal">
              {t('settings.userPreferences.theme')}
            </FieldLabel>
            <FieldContent>
              <ThemeSelect
                className="w-full"
                {...themeSwitcher}
                data-track-control="navigation:theme"
                data-track-section="settings:preferences"
              />
            </FieldContent>
          </Field>
        </PreferenceSection>

        <Separator />

        <PreferenceSection title={t('settings.userPreferences.content')}>
          <FieldGroup>
            <SettingsField label={t('settings.userPreferences.adultFilter')}>
              {(id) => (
                <FormSwitch
                  id={id}
                  name="adult_filter"
                  checked={preference.adultFilter}
                  onCheckedChange={(value) =>
                    preference.setAdultFilter(value === true)
                  }
                />
              )}
            </SettingsField>
          </FieldGroup>
        </PreferenceSection>

        <Separator />

        <PreferenceSection title={t('settings.userPreferences.sound')}>
          <FieldGroup>
            <SettingsField label={t('settings.userPreferences.enableSound')}>
              {(id) => (
                <FormSwitch
                  id={id}
                  name="enable_sound"
                  checked={preference.enableSound}
                  onCheckedChange={(value) =>
                    preference.setEnableSound(value !== false)
                  }
                />
              )}
            </SettingsField>
          </FieldGroup>
        </PreferenceSection>

        <Separator />

        <PreferenceSection title={t('settings.userPreferences.keyboard')}>
          <FieldGroup className="gap-3">
            <SettingsField
              label={tHotkeys('enabled')}
              info={tHotkeys('enabledHint')}
            >
              {(id) => (
                <FormSwitch
                  id={id}
                  name="hotkeys_enabled"
                  checked={preference.hotkeysEnabled}
                  onCheckedChange={(value) =>
                    preference.setHotkeysEnabled(value === true)
                  }
                />
              )}
            </SettingsField>

            <div
              className={cn(
                'border-border flex flex-col gap-3 border-l pl-3',
                hotkeysDisabled && 'opacity-60',
              )}
            >
              <SettingsField
                label={tHotkeys('suspendCharacterKeys')}
                info={tHotkeys('suspendCharacterKeysHint')}
                disabled={hotkeysDisabled}
              >
                {(id) => (
                  <FormSwitch
                    id={id}
                    name="suspend_character_keys"
                    disabled={hotkeysDisabled}
                    checked={preference.suspendCharacterKeys}
                    onCheckedChange={(value) =>
                      preference.setSuspendCharacterKeys(value === true)
                    }
                  />
                )}
              </SettingsField>
              <SettingsField
                label={tHotkeys('hideUnavailable')}
                info={tHotkeys('hideUnavailableHint')}
                disabled={hotkeysDisabled}
              >
                {(id) => (
                  <FormSwitch
                    id={id}
                    name="hide_unavailable_hotkeys"
                    disabled={hotkeysDisabled}
                    checked={preference.hideUnavailableHotkeys}
                    onCheckedChange={(value) =>
                      preference.setHideUnavailableHotkeys(value === true)
                    }
                  />
                )}
              </SettingsField>
            </div>

            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => runtime.showHotkeysModal()}
                data-track="settings:preferences:view-shortcuts"
              >
                {t('settings.userPreferences.viewShortcuts')}
              </Button>
            </div>
          </FieldGroup>
        </PreferenceSection>

        <Separator />

        <PreferenceSection title={t('settings.userPreferences.motion')}>
          <SettingsField
            label={t('settings.userPreferences.reducedMotion')}
            info={t('settings.userPreferences.reducedMotionHelp')}
            value={reducedMotionValue}
          />
        </PreferenceSection>
      </CardContent>
    </Card>
  );
}
