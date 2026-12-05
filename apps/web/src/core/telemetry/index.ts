import { CATEGORY_SAMPLING } from './catalog';
import { createDefaultSinks } from './sinks';
import { TelemetryTracker } from './tracker';

const isProduction = process.env.NODE_ENV === 'production';
const isDisabled = process.env.NEXT_PUBLIC_TELEMETRY_DISABLED === 'true';

/**
 * Application-wide tracker. Sinks are keyed by environment: development prints
 * every event to the console, production keeps Sentry breadcrumbs, and the
 * self-hosted Umami collector receives custom events when configured.
 *
 * See ADR 43 for the Umami transport.
 */
export const telemetry = new TelemetryTracker({
  sinks: createDefaultSinks(),
  enabled: !isDisabled,
  sampling: isProduction ? CATEGORY_SAMPLING : {},
});

export const { track, trackDynamic } = telemetry;

export {
  isTelemetrySection,
  TELEMETRY_SECTIONS,
  type TelemetrySection,
} from './catalog';
export { bucketLength, safePath, scrubMessage } from './redact';
export type { TrackOptions } from './tracker';
export { TelemetryTracker } from './tracker';
export type {
  InteractionEvent,
  LinkKind,
  TelemetryCategory,
  TelemetryEventName,
  TelemetryEventPropsMap,
  TelemetryProps,
  TelemetrySink,
  TelemetrySource,
} from './types';
