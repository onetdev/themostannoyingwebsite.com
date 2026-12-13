'use client';

import Script from 'next/script';
import { useEffect, useRef } from 'react';
import { type AppEnvironment, env } from '@/config/env';
import { hasPrivacyOptOut } from '@/platform/telemetry/sinks/privacy';
import type { Environment } from '@/schemas/environment';

import { getUmamiScriptSrc, getUmamiUrl, getUmamiWebsiteId } from './config';

export interface UmamiAnalyticsProps {
  /**
   * Deployment environment (`production`, `preview`, `development`).
   * Forwarded as Umami's `data-tag` so the dashboard can separate preview and
   * local traffic from production while sharing one website ID.
   */
  environment?: Environment;
  /** Runtime environment override, primarily for tests. */
  runtimeEnvironment?: AppEnvironment;
}

/**
 * Loads the self-hosted Umami tracker once per document.
 *
 * Analytics is optional: without `NEXT_PUBLIC_UMAMI_WEBSITE_ID` the component
 * renders nothing and the telemetry sink is not mounted. Pageviews are left to
 * Umami's auto tracking; the tracker config below strips query strings and
 * hashes from the reported URL and enables its Core Web Vitals collection.
 *
 * A single `[analytics]` status line explains whether tracking is on, why it is
 * off, and when the script is ready (or blocked). It makes "is analytics
 * working?" answerable from the console without opening the network tab.
 */
export function UmamiAnalytics({
  environment,
  runtimeEnvironment = env,
}: UmamiAnalyticsProps) {
  const websiteId = getUmamiWebsiteId(runtimeEnvironment);
  // Same gate as the telemetry console sink: development, or production when
  // `NEXT_PUBLIC_TELEMETRY_CONSOLE=true`.
  const statusLogEnabled =
    !runtimeEnvironment.isProduction || runtimeEnvironment.telemetry.console;
  const telemetryDisabled = runtimeEnvironment.telemetry.disabled;
  const hasLoggedStatus = useRef(false);
  const hasLoggedReady = useRef(false);
  const hasLoggedError = useRef(false);

  useEffect(() => {
    if (!statusLogEnabled || hasLoggedStatus.current) {
      return;
    }
    hasLoggedStatus.current = true;

    if (!websiteId) {
      console.info(
        '[analytics] disabled: NEXT_PUBLIC_UMAMI_WEBSITE_ID is not set',
      );
      return;
    }

    const privacyOptOut = hasPrivacyOptOut();
    console.info('[analytics] enabled', {
      provider: 'umami',
      script: getUmamiScriptSrc(runtimeEnvironment),
      websiteId,
      environment,
      pageviews: 'enabled',
      customEvents: telemetryDisabled
        ? 'disabled (NEXT_PUBLIC_TELEMETRY_DISABLED)'
        : 'enabled',
      privacyOptOut,
    });

    if (privacyOptOut) {
      console.info(
        '[analytics] custom events suppressed by globalPrivacyControl/doNotTrack',
      );
    }
  }, [
    environment,
    runtimeEnvironment,
    statusLogEnabled,
    telemetryDisabled,
    websiteId,
  ]);

  if (!websiteId) {
    return null;
  }

  const handleReady = () => {
    if (!statusLogEnabled || hasLoggedReady.current) {
      return;
    }
    hasLoggedReady.current = true;
    console.info('[analytics] tracker ready');
  };

  const handleError = () => {
    if (!statusLogEnabled || hasLoggedError.current) {
      return;
    }
    hasLoggedError.current = true;
    console.warn(
      '[analytics] tracker failed to load; it may be blocked by an extension or network policy',
    );
  };

  return (
    <Script
      id="umami-analytics"
      src={getUmamiScriptSrc(runtimeEnvironment)}
      strategy="afterInteractive"
      data-website-id={websiteId}
      data-host-url={getUmamiUrl(runtimeEnvironment)}
      data-performance="true"
      data-exclude-search="true"
      data-exclude-hash="true"
      data-do-not-track="true"
      data-tag={environment}
      onReady={handleReady}
      onError={handleError}
    />
  );
}
