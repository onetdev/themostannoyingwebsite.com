import { DEFAULT_BASE_URL } from '@maw/content-sdk/constants';
import { trimTrailingSlashes } from '@maw/utils/url';
import * as z from 'zod';

export const DEFAULT_UMAMI_URL = 'https://stats.themostannoyingwebsite.com';

/**
 * Empty and whitespace-only values are treated as unset. This keeps CI
 * environments that expand an unset variable to `""` from failing validation
 * or producing a relative Content API URL.
 */
function emptyToUndefined(value: unknown): unknown {
  return typeof value === 'string' && value.trim() === '' ? undefined : value;
}

const BooleanStringSchema = z.preprocess(
  emptyToUndefined,
  z.enum(['true', 'false']).optional(),
);

const EnvironmentSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  NEXT_PUBLIC_API_URL: z.preprocess(emptyToUndefined, z.url().optional()),
  NEXT_PUBLIC_UMAMI_URL: z.preprocess(emptyToUndefined, z.url().optional()),
  NEXT_PUBLIC_UMAMI_WEBSITE_ID: z.preprocess(
    emptyToUndefined,
    z.string().optional(),
  ),
  NEXT_PUBLIC_SENTRY_CLIENT_DSN: z.preprocess(
    emptyToUndefined,
    z.string().optional(),
  ),
  NEXT_PUBLIC_SENTRY_ENABLED: BooleanStringSchema,
  NEXT_PUBLIC_TELEMETRY_CONSOLE: BooleanStringSchema,
  NEXT_PUBLIC_TELEMETRY_DISABLED: BooleanStringSchema,
});

export type AppEnvironment = {
  isProduction: boolean;
  isDevelopment: boolean;
  /** Absolute Content API base URL, without a trailing slash. */
  contentApiBaseUrl: string;
  umami: {
    url: string;
    websiteId?: string;
  };
  telemetry: {
    console: boolean;
    disabled: boolean;
  };
  sentry: {
    dsn?: string;
    enabled: boolean;
  };
};

/**
 * Pure environment parser. Kept separate from the singleton so tests can
 * validate empty values, defaults and normalization without mutating the
 * process environment.
 */
export function parseEnv(
  raw: Record<string, string | undefined>,
): AppEnvironment {
  const parsed = EnvironmentSchema.parse(raw);

  return {
    isProduction: parsed.NODE_ENV === 'production',
    isDevelopment: parsed.NODE_ENV === 'development',
    contentApiBaseUrl: trimTrailingSlashes(
      (parsed.NEXT_PUBLIC_API_URL ?? DEFAULT_BASE_URL).trim(),
    ),
    umami: {
      url: trimTrailingSlashes(
        (parsed.NEXT_PUBLIC_UMAMI_URL ?? DEFAULT_UMAMI_URL).trim(),
      ),
      websiteId: parsed.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim() || undefined,
    },
    telemetry: {
      console: parsed.NEXT_PUBLIC_TELEMETRY_CONSOLE === 'true',
      disabled: parsed.NEXT_PUBLIC_TELEMETRY_DISABLED === 'true',
    },
    sentry: {
      dsn: parsed.NEXT_PUBLIC_SENTRY_CLIENT_DSN,
      enabled: parsed.NEXT_PUBLIC_SENTRY_ENABLED !== 'false',
    },
  };
}

/**
 * The only module in the app allowed to read `process.env`. Public variables
 * are read with explicit property accesses so Next.js can inline them into the
 * client bundle; a bare `process.env` object would not be inlined.
 */
export const env = parseEnv({
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_UMAMI_URL: process.env.NEXT_PUBLIC_UMAMI_URL,
  NEXT_PUBLIC_UMAMI_WEBSITE_ID: process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID,
  NEXT_PUBLIC_SENTRY_CLIENT_DSN: process.env.NEXT_PUBLIC_SENTRY_CLIENT_DSN,
  NEXT_PUBLIC_SENTRY_ENABLED: process.env.NEXT_PUBLIC_SENTRY_ENABLED,
  NEXT_PUBLIC_TELEMETRY_CONSOLE: process.env.NEXT_PUBLIC_TELEMETRY_CONSOLE,
  NEXT_PUBLIC_TELEMETRY_DISABLED: process.env.NEXT_PUBLIC_TELEMETRY_DISABLED,
});
