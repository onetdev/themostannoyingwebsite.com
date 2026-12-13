'use client';

import { ScreensaverSettings } from '@/features/disruptions/components/Screensaver/ScreensaverSettings';
import { ExperimentSettings } from '@/platform/experiments/components';
import { useExperimentPreferencesStore } from '@/stores';

type ExperimentPreferencesProps = {
  className?: string;
  listClassName?: string;
};

/**
 * Connects the registry-driven settings surface to the experiment preferences store.
 * The only feature-specific panel lives here, so `platform/experiments` can stay
 * panel-agnostic.
 */
export function ExperimentPreferences({
  className = '',
  listClassName = '',
}: ExperimentPreferencesProps) {
  const flags = useExperimentPreferencesStore((state) => state.flags);
  const isReady = useExperimentPreferencesStore((state) => state.isReady);
  const setFlagIndeterminate = useExperimentPreferencesStore(
    (state) => state.setFlagIndeterminate,
  );
  const allEnable = useExperimentPreferencesStore((state) => state.allEnable);
  const allDisable = useExperimentPreferencesStore((state) => state.allDisable);

  return (
    <ExperimentSettings
      className={className}
      listClassName={listClassName}
      flags={flags}
      hydrated={isReady}
      onToggle={setFlagIndeterminate}
      onEnableAll={allEnable}
      onDisableAll={allDisable}
      renderExtra={(entry, enabled) =>
        entry.key === 'screensaver' && enabled ? <ScreensaverSettings /> : null
      }
    />
  );
}
