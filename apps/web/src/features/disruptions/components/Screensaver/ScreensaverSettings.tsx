'use client';

import {
  Button,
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
import { emit } from '@/platform/events/event-bus';
import { useExperimentPreferencesStore } from '@/stores';
import type { ScreensaverVariant } from '../../schemas';

const timeoutOptions = ['15', '30', '60', '300', '900'] as const;
const variantOptions = ['bouncingLogo', 'maze'] as const;

/**
 * Screensaver-specific configuration. Options stay visible while the
 * experiment is off but are disabled behind an explanatory overlay so the
 * visitor can still preview the selected screensaver immediately.
 */
export function ScreensaverSettings() {
  const isEnabled = useExperimentPreferencesStore(
    (state) => state.flags.screensaver,
  );
  const screensaver = useExperimentPreferencesStore(
    (state) => state.screensaver,
  );
  const setScreensaverTimeoutSeconds = useExperimentPreferencesStore(
    (state) => state.setScreensaverTimeoutSeconds,
  );
  const setScreensaverVariant = useExperimentPreferencesStore(
    (state) => state.setScreensaverVariant,
  );
  const t = useTranslations('disruptions.experiments.screensaver');

  const handlePreview = () => {
    emit('screensaver:preview-requested');
  };

  return (
    <div
      className="flex flex-col gap-4"
      data-testid="screensaver-settings"
      data-enabled={isEnabled}
    >
      <div className="relative flex flex-col gap-4">
        <div
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          aria-disabled={!isEnabled}
          data-testid="screensaver-fields"
        >
          <Field orientation="vertical" className="gap-2">
            <FieldLabel className="text-sm font-normal">
              {t('variant.label')}
            </FieldLabel>
            <FieldContent>
              <Select
                name="screensaver_variant"
                disabled={!isEnabled}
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
                <SelectTrigger
                  className="w-full"
                  data-testid="screensaver-variant-select"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent
                  data-track-control="experiments:screensaver-variant"
                  data-track-section="experiments:page"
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
                disabled={!isEnabled}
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
                <SelectTrigger
                  className="w-full"
                  data-testid="screensaver-timeout-select"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent
                  data-track-control="experiments:screensaver-timer"
                  data-track-section="experiments:page"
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
        <div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!isEnabled}
            onClick={handlePreview}
            data-testid="screensaver-preview-button"
            data-track="experiments:page:preview-screensaver"
          >
            {t('previewNow')}
          </Button>
        </div>
        {!isEnabled ? (
          <div
            className="bg-background/65 absolute inset-0 z-10 flex items-center justify-center rounded-md p-4 text-center text-sm font-medium backdrop-blur-[1px]"
            data-testid="screensaver-disabled-overlay"
            role="status"
          >
            {t('disabledHint')}
          </div>
        ) : null}
      </div>
    </div>
  );
}
