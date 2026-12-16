/**
 * @jest-environment jsdom
 */
import { EXPERIMENT_REGISTRY } from '@/platform/experiments/registry';
import {
  hydrateExperimentFlags,
  hydrateExperimentPreferences,
  useExperimentPreferencesStore,
} from './experiment-preferences';
import { PUBLIC_EXPERIMENT_KEYS } from './experiment-preferences-schema';

const current = () => useExperimentPreferencesStore.getState();

describe('hydrateExperimentFlags', () => {
  it('fills missing keys from the registry defaults', () => {
    const flags = hydrateExperimentFlags({ screensaver: false });

    expect(flags.screensaver).toBe(false);
    expect(flags.deadPixel).toBe(EXPERIMENT_REGISTRY.defaults.deadPixel);
    expect(Object.keys(flags).sort()).toEqual(
      EXPERIMENT_REGISTRY.all.map(({ key }) => key).sort(),
    );
  });

  it('drops unknown keys', () => {
    const flags = hydrateExperimentFlags({
      unknownExperiment: true,
      screensaver: true,
    });

    expect(flags).not.toHaveProperty('unknownExperiment');
    expect(flags.screensaver).toBe(true);
  });

  it('falls back to defaults for malformed input', () => {
    expect(hydrateExperimentFlags(null)).toEqual(EXPERIMENT_REGISTRY.defaults);
    expect(hydrateExperimentFlags('nope')).toEqual(
      EXPERIMENT_REGISTRY.defaults,
    );
  });
});

describe('hydrateExperimentPreferences', () => {
  it('recomputes the derived public level from merged flags', () => {
    const state = hydrateExperimentPreferences(
      {
        flags: { screensaver: true },
        publicLevel: { current: 0, max: 0 },
      },
      current(),
    );
    const expectedActive = PUBLIC_EXPERIMENT_KEYS.filter(
      (key) => EXPERIMENT_REGISTRY.defaults[key],
    ).length;

    expect(state.publicLevel).toEqual({
      current: expectedActive,
      max: PUBLIC_EXPERIMENT_KEYS.length,
    });
  });

  it('merges valid screensaver settings', () => {
    const state = hydrateExperimentPreferences(
      { screensaver: { timeoutSeconds: 60, variant: 'maze' } },
      current(),
    );

    expect(state.screensaver).toEqual({
      timeoutSeconds: 60,
      variant: 'maze',
    });
  });

  it('keeps the current screensaver for invalid settings', () => {
    const initial = current();
    const state = hydrateExperimentPreferences(
      { screensaver: { timeoutSeconds: 'nope', variant: 'nope' } },
      initial,
    );

    expect(state.screensaver).toEqual(initial.screensaver);
  });

  it('preserves the current hydration flag', () => {
    const initial = current();
    const state = hydrateExperimentPreferences({}, initial);

    expect(state.isReady).toBe(initial.isReady);
  });
});
