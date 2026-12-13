import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import config from '@/core/config';
import { EXPERIMENT_REGISTRY } from '@/core/experiments/registry';
import type { ScreensaverVariant } from '@/features/disruptions/schemas';
import { broadcastChannelSync } from '@/stores/utils/sync';
import {
  type ExperimentKey,
  type ExperimentPreferencesState,
  ExperimentPreferencesStateSchema,
  PUBLIC_EXPERIMENT_KEYS,
} from './experiment-preferences-schema';

export const EXPERIMENT_PREFERENCES_STORAGE_KEY =
  'zustand-pain-preferences-storage';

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
  setScreensaverTimeoutSeconds: (timeoutSeconds: number) => void;
  setScreensaverVariant: (variant: ScreensaverVariant) => void;
}

export interface ExperimentPreferencesStore
  extends ExperimentPreferencesState,
    ExperimentPreferencesActions {}

const initialStateFlags: ExperimentPreferencesState['flags'] =
  EXPERIMENT_REGISTRY.defaults;

const initialState: ExperimentPreferencesState = {
  flags: initialStateFlags,
  publicLevel: calculatePublicLevelMeta(initialStateFlags),
  screensaver: {
    timeoutSeconds: config.disruptions.screensaver.defaultTimeoutSeconds,
    variant: config.disruptions.screensaver
      .defaultVariant as ScreensaverVariant,
  },
};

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
            (Object.keys(initialStateFlags) as ExperimentKey[]).forEach(
              (key) => {
                newFlags[key] = false;
              },
            );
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
        version: 5,
        migrate: (persistedState, _version) => {
          const sanitizedSchema =
            ExperimentPreferencesStateSchema.strip().parse(persistedState);

          const flags = {
            ...initialStateFlags,
            ...sanitizedSchema.flags,
          };

          return {
            flags,
            publicLevel: calculatePublicLevelMeta(flags),
            screensaver: {
              ...initialState.screensaver,
              ...sanitizedSchema.screensaver,
            },
          } satisfies ExperimentPreferencesState;
        },
      },
    ),
  );
