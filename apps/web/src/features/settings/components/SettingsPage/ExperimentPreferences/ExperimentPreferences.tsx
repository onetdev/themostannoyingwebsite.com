'use client';

import type { ReactNode } from 'react';
import type { ExperimentKey } from '@/platform/experiments';
import { ExperimentSettings } from '@/platform/experiments/components';
import { useExperimentPreferencesStore } from '@/stores';

type ExperimentPreferencesProps = {
  className?: string;
  listClassName?: string;
  /** Feature-owned panels keyed by experiment, composed by the app route. */
  extras?: Partial<Record<ExperimentKey, ReactNode>>;
};

/**
 * Connects the registry-driven settings surface to the experiment preferences
 * store. Feature-specific panels are passed in as `extras` by the app route, so
 * the settings feature stays free of imports from other features.
 */
export function ExperimentPreferences({
  className = '',
  listClassName = '',
  extras,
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
        enabled ? (extras?.[entry.key] ?? null) : null
      }
    />
  );
}
