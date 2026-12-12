import * as z from 'zod';
import {
  EXPERIMENT_REGISTRY,
  type ExperimentKey,
} from '@/core/experiments/registry';
import { ScreensaverVariantSchema } from '@/features/disruptions/schemas';

export const PAIN_POINT_LIST = EXPERIMENT_REGISTRY.all.map(({ key }) => key);

export const PUBLIC_PAIN_POINT_LIST = EXPERIMENT_REGISTRY.public.map(
  ({ key }) => key,
);

export const PRIVATE_PAIN_POINT_LIST = EXPERIMENT_REGISTRY.internal.map(
  ({ key }) => key,
);

export const PrivatePainPointSchema = z.enum(PRIVATE_PAIN_POINT_LIST);
export type PrivatePainPoint = (typeof PRIVATE_PAIN_POINT_LIST)[number];

export const PublicPainPointSchema = z.enum(PUBLIC_PAIN_POINT_LIST);

export const PainPointSchema = z.enum(PAIN_POINT_LIST);
export type PainPointKey = ExperimentKey;

export const PainPreferencesStateSchema = z.object({
  flags: z.record(PainPointSchema, z.boolean()),
  publicLevel: z.object({
    current: z.number(),
    max: z.number(),
  }),
  screensaver: z.object({
    timeoutSeconds: z.number(),
    variant: ScreensaverVariantSchema,
  }),
});

export type PainPreferencesState = z.infer<typeof PainPreferencesStateSchema>;
