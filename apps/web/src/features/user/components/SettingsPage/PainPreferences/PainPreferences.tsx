'use client';

import { ExperimentSettings } from '@/core/experiments/components';
import { ScreensaverSettings } from '@/features/disruptions/components/Screensaver/ScreensaverSettings';
import { usePainPreferencesStore } from '@/stores';

type PainPreferencesProps = {
  className?: string;
  listClassName?: string;
};

/**
 * Connects the registry-driven settings surface to the pain-preferences store.
 * The only feature-specific panel lives here, so `core/experiments` can stay
 * panel-agnostic.
 */
export function PainPreferences({
  className = '',
  listClassName = '',
}: PainPreferencesProps) {
  const flags = usePainPreferencesStore((state) => state.flags);
  const setFlagIndeterminate = usePainPreferencesStore(
    (state) => state.setFlagIndeterminate,
  );
  const allEnable = usePainPreferencesStore((state) => state.allEnable);
  const allDisable = usePainPreferencesStore((state) => state.allDisable);

  return (
    <ExperimentSettings
      className={className}
      listClassName={listClassName}
      flags={flags}
      onToggle={setFlagIndeterminate}
      onEnableAll={allEnable}
      onDisableAll={allDisable}
      renderExtra={(entry, enabled) =>
        entry.key === 'screensaver' && enabled ? <ScreensaverSettings /> : null
      }
    />
  );
}
