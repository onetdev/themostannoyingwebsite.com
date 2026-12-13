import {
  isSensitiveTelemetryControl,
  isSensitiveTelemetrySection,
} from '@/platform/telemetry/catalog';
import { hasPrivacyOptOut } from '@/platform/telemetry/sinks/privacy';
import type {
  InteractionEvent,
  TelemetryEventName,
  TelemetrySink,
} from '@/platform/telemetry/types';

import type { UmamiTracker } from './types';

/**
 * Umami already reports these on its own: pageviews through auto tracking and
 * Core Web Vitals through `data-performance`. Forwarding the catalog
 * equivalents would double count them in the dashboard.
 */
export const UMAMI_EXCLUDED_EVENTS: ReadonlySet<TelemetryEventName> = new Set([
  'nav.route-view',
  'perf.web-vital',
]);

/**
 * Events emitted before the `afterInteractive` script installs `window.umami`.
 * The queue keeps the early session/funnel trail without growing unbounded when
 * the script is blocked or analytics is not configured.
 */
const MAX_PENDING_EVENTS = 50;

function readClient(): UmamiTracker | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }

  return window.umami;
}

function isSensitive(event: InteractionEvent): boolean {
  const props = event.props as Record<string, unknown>;
  return (
    isSensitiveTelemetrySection(props.section) ||
    isSensitiveTelemetryControl(props.control)
  );
}

function isForwardable(event: InteractionEvent): boolean {
  if (hasPrivacyOptOut() || UMAMI_EXCLUDED_EVENTS.has(event.name)) {
    return false;
  }

  return !isSensitive(event);
}

function send(client: UmamiTracker, event: InteractionEvent): void {
  const props = event.props as Record<string, string | number | boolean>;

  // Event props win over the envelope on purpose: `nav.locale-change.locale`
  // is the target locale and `ui.toggle.source` is the toggle's own origin.
  // Umami attaches language and URL on its own, so the envelope locale is not
  // duplicated here.
  client.track(event.name, {
    category: event.category,
    route: event.route,
    ...(event.routeAlias === undefined ? {} : { routeAlias: event.routeAlias }),
    ...(event.durationMs === undefined ? {} : { durationMs: event.durationMs }),
    ...props,
  });
}

/**
 * Forwards the typed interaction catalog to the self-hosted Umami collector as
 * custom events (ADR 43).
 *
 * Privacy posture mirrors the Sentry sink: explicit GPC/DNT opt-outs and events
 * scoped to sensitive surfaces never leave the browser. Prop values have
 * already been sanitised (input values, query strings and secrets are stripped)
 * by the tracker before any sink runs. Neither the ephemeral `sessionId` nor
 * the event `id` is forwarded.
 */
export function createUmamiSink(): TelemetrySink {
  let pending: InteractionEvent[] = [];

  function drain(client: UmamiTracker): void {
    const queued = pending;
    pending = [];
    for (const event of queued) {
      if (isForwardable(event)) {
        send(client, event);
      }
    }
  }

  return {
    name: 'umami',
    handle(event) {
      if (!isForwardable(event)) {
        return;
      }

      const client = readClient();
      if (!client) {
        if (pending.length < MAX_PENDING_EVENTS) {
          pending.push(event);
        }
        return;
      }

      drain(client);
      send(client, event);
    },
    flush() {
      const client = readClient();
      if (client) {
        drain(client);
      } else if (hasPrivacyOptOut()) {
        pending = [];
      }
    },
  };
}
