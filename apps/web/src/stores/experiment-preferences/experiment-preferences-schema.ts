import * as z from 'zod';
import { ScreensaverVariantSchema } from '@/features/disruptions/schemas';
import { EXPERIMENT_REGISTRY } from '@/platform/experiments/registry';

export type { ExperimentKey } from '@/platform/experiments/registry';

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
