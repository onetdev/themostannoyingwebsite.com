import { createAnalyticsSinks } from '@/core/analytics/sinks';

import type { TelemetrySink } from '../types';
import { createBusSink } from './bus';
import { createConsoleSink } from './console';
import { createSentrySink } from './sentry';

const isProduction = process.env.NODE_ENV === 'production';

function isConsoleEnabled(): boolean {
  if (!isProduction) {
    return true;
  }
  return process.env.NEXT_PUBLIC_TELEMETRY_CONSOLE === 'true';
}

/**
 * Default sink composition:
 * - bus: always (feeds `/debug` and any in-app listener)
 * - sentry: always (breadcrumbs, allowlisted categories only)
 * - analytics provider: when configured (custom events, ADR 43)
 * - console: development (or `NEXT_PUBLIC_TELEMETRY_CONSOLE=true`)
 *
 * The typed events reach the configured analytics provider; pageviews and web
 * vitals are collected by the provider's own tracker so they are not forwarded
 * twice. See ADR 43 and `adr/0037-user-interaction-telemetry.md`.
 */
export function createDefaultSinks(): TelemetrySink[] {
  const sinks: TelemetrySink[] = [
    createBusSink(),
    createSentrySink(),
    ...createAnalyticsSinks(),
  ];

  if (isConsoleEnabled()) {
    sinks.push(createConsoleSink());
  }

  return sinks;
}
