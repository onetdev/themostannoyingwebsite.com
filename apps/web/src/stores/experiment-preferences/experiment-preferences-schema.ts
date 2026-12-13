import * as z from 'zod';
import { EXPERIMENT_REGISTRY } from '@/core/experiments/registry';
import { ScreensaverVariantSchema } from '@/features/disruptions/schemas';

export type { ExperimentKey } from '@/core/experiments/registry';

export const EXPERIMENT_KEYS = EXPERIMENT_REGISTRY.all.map(({ key }) => key);

export const PUBLIC_EXPERIMENT_KEYS = EXPERIMENT_REGISTRY.public.map(
  ({ key }) => key,
);

export const ExperimentKeySchema = z.enum(EXPERIMENT_KEYS);

export const PersistedExperimentFlagsSchema = z.record(z.string(), z.boolean());

export const PersistedScreensaverSchema = z.object({
  timeoutSeconds: z.number(),
  variant: ScreensaverVariantSchema,
});

export const ExperimentPreferencesStateSchema = z.object({
  flags: z.record(ExperimentKeySchema, z.boolean()),
  publicLevel: z.object({
    current: z.number(),
    max: z.number(),
  }),
  screensaver: z.object({
    timeoutSeconds: z.number(),
    variant: ScreensaverVariantSchema,
  }),
});

export type ExperimentPreferencesState = z.infer<
  typeof ExperimentPreferencesStateSchema
>;
