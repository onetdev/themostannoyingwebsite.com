'use client';

import {
  Field,
  FieldContent,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useExperimentPreferencesStore } from '@/stores';
import type { ScreensaverVariant } from '../../schemas';

const timeoutOptions = ['15', '30', '60', '300', '900'] as const;
const variantOptions = ['bouncingLogo', 'maze'] as const;

/**
 * Screensaver-specific configuration shown under its settings toggle. Kept
 * feature-owned so the generic experiment surface stays free of panel
 * interfaces.
 */
export function ScreensaverSettings() {
  const screensaver = useExperimentPreferencesStore(
    (state) => state.screensaver,
  );
  const setScreensaverTimeoutSeconds = useExperimentPreferencesStore(
    (state) => state.setScreensaverTimeoutSeconds,
  );
  const setScreensaverVariant = useExperimentPreferencesStore(
    (state) => state.setScreensaverVariant,
  );
  const t = useTranslations('disruptions.experiments.items.screensaver');

  return (
    <div className="ml-8 flex flex-col gap-4">
      <Field orientation="vertical" className="gap-2">
        <FieldLabel className="text-sm font-normal">
          {t('variant.label')}
        </FieldLabel>
        <FieldContent>
          <Select
            name="screensaver_variant"
            items={variantOptions.map((value) => ({
              value,
              label: t(`variant.options.${value}`),
            }))}
            value={screensaver.variant}
            onValueChange={(value) => {
              if (value == null) {
                return;
              }
              setScreensaverVariant(value as ScreensaverVariant);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              data-track-control="settings:screensaver-variant"
              data-track-section="settings:pain-preferences"
            >
              {variantOptions.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`variant.options.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FieldContent>
      </Field>

      <Field orientation="vertical" className="gap-2">
        <FieldLabel className="text-sm font-normal">
          {t('timer.label')}
        </FieldLabel>
        <FieldContent>
          <Select
            name="screensaver_timeout"
            items={timeoutOptions.map((value) => ({
              value,
              label: t(`timer.options.${value}`),
            }))}
            value={screensaver.timeoutSeconds.toString()}
            onValueChange={(value) => {
              if (value == null) {
                return;
              }
              setScreensaverTimeoutSeconds(parseInt(value, 10));
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              data-track-control="settings:screensaver-timer"
              data-track-section="settings:pain-preferences"
            >
              {timeoutOptions.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`timer.options.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FieldContent>
      </Field>
    </div>
  );
}
