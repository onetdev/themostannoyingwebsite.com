import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { config } from '@/config';
import type { ScreensaverVariant } from '@/features/disruptions/schemas';
import { EXPERIMENT_REGISTRY } from '@/platform/experiments/registry';
import { broadcastChannelSync } from '@/stores/utils/sync';
import {
  EXPERIMENT_KEYS,
  type ExperimentKey,
  type ExperimentPreferencesState,
  PersistedExperimentFlagsSchema,
  PersistedScreensaverSchema,
  PUBLIC_EXPERIMENT_KEYS,
} from './experiment-preferences-schema';

/** Persisted key kept for backward compatibility with existing local storage state. */
export const EXPERIMENT_PREFERENCES_STORAGE_KEY =
  'zustand-pain-preferences-storage';
export const EXPERIMENT_PREFERENCES_VERSION = 6;

type PersistedExperimentPreferences = {
  flags: Record<string, boolean>;
  screensaver: ExperimentPreferencesState['screensaver'];
};

function calculatePublicLevelMeta(
  experimentFlags: ExperimentPreferencesState['flags'],
): ExperimentPreferencesState['publicLevel'] {
  const current = PUBLIC_EXPERIMENT_KEYS.reduce(
    (acc, exp) => acc + (experimentFlags[exp] ? 1 : 0),
    0,
  );

  return {
    current,
    max: PUBLIC_EXPERIMENT_KEYS.length,
  };
}

export interface ExperimentPreferencesActions {
  allDisable: () => void;
  allEnable: () => void;
  setFlag: (key: ExperimentKey, value: boolean) => void;
  setFlagIndeterminate: (
    key: ExperimentKey,
    value: boolean | 'indeterminate',
  ) => void;
  setIsReady: (isReady: boolean) => void;
  setScreensaverTimeoutSeconds: (timeoutSeconds: number) => void;
  setScreensaverVariant: (variant: ScreensaverVariant) => void;
}

export interface ExperimentPreferencesStore
  extends ExperimentPreferencesState,
    ExperimentPreferencesActions {
  isReady: boolean;
}

const initialStateFlags: ExperimentPreferencesState['flags'] = {
  ...EXPERIMENT_REGISTRY.defaults,
};

const initialState: ExperimentPreferencesState & { isReady: boolean } = {
  flags: initialStateFlags,
  publicLevel: calculatePublicLevelMeta(initialStateFlags),
  screensaver: {
    timeoutSeconds: config.disruptions.screensaver.defaultTimeoutSeconds,
    variant: config.disruptions.screensaver
      .defaultVariant as ScreensaverVariant,
  },
  isReady: false,
};

/**
 * Rebuilds the flag map from registry defaults plus any known persisted values.
 * Unknown keys are dropped, missing keys fall back to defaults, and malformed
 * payloads fall back to a fully default map.
 */
export function hydrateExperimentFlags(
  value: unknown,
): ExperimentPreferencesState['flags'] {
  const flags = { ...EXPERIMENT_REGISTRY.defaults };
  const parsed = PersistedExperimentFlagsSchema.safeParse(value);

  if (!parsed.success) {
    return flags;
  }

  for (const key of EXPERIMENT_KEYS) {
    const stored = parsed.data[key];

    if (typeof stored === 'boolean') {
      flags[key] = stored;
    }
  }

  return flags;
}

/**
 * Persist merge for both initial hydration and version migrations. The derived
 * public level is never trusted from storage; it is always recomputed from the
 * merged flags.
 */
export function hydrateExperimentPreferences(
  persisted: unknown,
  current: ExperimentPreferencesStore,
): ExperimentPreferencesStore {
  const stored =
    typeof persisted === 'object' && persisted !== null
      ? (persisted as Record<string, unknown>)
      : {};
  const flags = hydrateExperimentFlags(stored.flags);
  const screensaver = PersistedScreensaverSchema.safeParse(stored.screensaver);

  return {
    ...current,
    flags,
    publicLevel: calculatePublicLevelMeta(flags),
    screensaver: screensaver.success ? screensaver.data : current.screensaver,
  };
}

export const useExperimentPreferencesStore =
  create<ExperimentPreferencesStore>()(
    persist(
      broadcastChannelSync<ExperimentPreferencesStore>(
        EXPERIMENT_PREFERENCES_STORAGE_KEY,
      )((set) => ({
        ...initialState,
        allDisable: () =>
          set((state) => {
            const newFlags = { ...state.flags };
            for (const key of EXPERIMENT_KEYS) {
              newFlags[key] = false;
            }
            return {
              ...state,
              flags: newFlags,
              publicLevel: calculatePublicLevelMeta(newFlags),
            };
          }),
        allEnable: () => {
          set((state) => {
            const nextFlags = { ...state.flags };
            PUBLIC_EXPERIMENT_KEYS.forEach((key) => {
              nextFlags[key] = true;
            });
            return {
              ...state,
              flags: nextFlags,
              publicLevel: calculatePublicLevelMeta(nextFlags),
            };
          });
        },
        setFlag: (key, value) =>
          set((state) => {
            const nextFlags = { ...state.flags, [key]: value };
            return {
              ...state,
              flags: nextFlags,
              publicLevel: calculatePublicLevelMeta(nextFlags),
            };
          }),
        setFlagIndeterminate: (
          key: ExperimentKey,
          value: boolean | 'indeterminate',
        ) =>
          set((state) => {
            const nextValue =
              value === 'indeterminate' ? initialStateFlags[key] : value;
            const nextFlags = { ...state.flags, [key]: nextValue };
            return {
              ...state,
              flags: nextFlags,
              publicLevel: calculatePublicLevelMeta(nextFlags),
            };
          }),
        setIsReady: (isReady) => set({ isReady }),
        setScreensaverTimeoutSeconds: (timeoutSeconds) =>
          set(({ screensaver, ...stateRest }) => ({
            ...stateRest,
            screensaver: { ...screensaver, timeoutSeconds },
          })),
        setScreensaverVariant: (variant) =>
          set(({ screensaver, ...stateRest }) => ({
            ...stateRest,
            screensaver: { ...screensaver, variant },
          })),
      })),
      {
        name: EXPERIMENT_PREFERENCES_STORAGE_KEY,
        storage: createJSONStorage(() => localStorage),
        version: EXPERIMENT_PREFERENCES_VERSION,
        partialize: (state) => ({
          flags: state.flags,
          screensaver: state.screensaver,
        }),
        merge: (persistedState, currentState) =>
          hydrateExperimentPreferences(persistedState, currentState),
        migrate: (persistedState) =>
          persistedState as PersistedExperimentPreferences,
        onRehydrateStorage: (state) => () => {
          state.setIsReady(true);
        },
      },
    ),
  );
