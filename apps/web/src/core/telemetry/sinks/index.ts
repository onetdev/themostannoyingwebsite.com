import { isUmamiConfigured } from '@/core/analytics/config';

import type { TelemetrySink } from '../types';
import { createBusSink } from './bus';
import { createConsoleSink } from './console';
import { createSentrySink } from './sentry';
import { createUmamiSink } from './umami';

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
 * - umami: when `NEXT_PUBLIC_UMAMI_WEBSITE_ID` is configured (custom events,
 *   ADR 43)
 * - console: development (or `NEXT_PUBLIC_TELEMETRY_CONSOLE=true`)
 *
 * The typed events reach the self-hosted Umami collector; pageviews and web
 * vitals are collected by Umami's own tracker so they are not forwarded twice.
 * See ADR 43 and `adr/0037-user-interaction-telemetry.md`.
 */
export function createDefaultSinks(): TelemetrySink[] {
  const sinks: TelemetrySink[] = [createBusSink(), createSentrySink()];

  if (isUmamiConfigured()) {
    sinks.push(createUmamiSink());
  }

  if (isConsoleEnabled()) {
    sinks.push(createConsoleSink());
  }

  return sinks;
}
