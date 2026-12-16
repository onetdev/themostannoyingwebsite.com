import type { TelemetrySink } from '@/platform/telemetry/types';

import { isUmamiConfigured } from './providers/umami/config';
import { createUmamiSink } from './providers/umami/sink';

/**
 * Provider-neutral analytics sinks for the interaction tracker.
 *
 * `platform/telemetry` composes this factory and never names the analytics vendor.
 * The current provider is Umami; replacing it means changing this module and
 * the provider directory, not the tracker.
 */
export function createAnalyticsSinks(): TelemetrySink[] {
  if (!isUmamiConfigured()) {
    return [];
  }

  return [createUmamiSink()];
}
