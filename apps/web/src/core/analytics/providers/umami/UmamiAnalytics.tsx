'use client';

import Script from 'next/script';
import { useEffect, useRef } from 'react';
import { hasPrivacyOptOut } from '@/core/telemetry/sinks/privacy';
import type { Environment } from '@/schemas/environment';

import { getUmamiScriptSrc, getUmamiUrl, getUmamiWebsiteId } from './config';

/**
 * Same gate as the telemetry console sink: development, or production when
 * `NEXT_PUBLIC_TELEMETRY_CONSOLE=true`. The website ID is public (it is a
 * script attribute), so the status line is safe to print.
 */
const isStatusLogEnabled =
  process.env.NODE_ENV !== 'production' ||
  process.env.NEXT_PUBLIC_TELEMETRY_CONSOLE === 'true';

const isTelemetryDisabled =
  process.env.NEXT_PUBLIC_TELEMETRY_DISABLED === 'true';

export interface UmamiAnalyticsProps {
  /**
   * Deployment environment (`production`, `preview`, `development`).
   * Forwarded as Umami's `data-tag` so the dashboard can separate preview and
   * local traffic from production while sharing one website ID.
   */
  environment?: Environment;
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
export function UmamiAnalytics({ environment }: UmamiAnalyticsProps) {
  const websiteId = getUmamiWebsiteId();
  const hasLoggedStatus = useRef(false);
  const hasLoggedReady = useRef(false);
  const hasLoggedError = useRef(false);

  useEffect(() => {
    if (!isStatusLogEnabled || hasLoggedStatus.current) {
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
      script: getUmamiScriptSrc(),
      websiteId,
      environment,
      pageviews: 'enabled',
      customEvents: isTelemetryDisabled
        ? 'disabled (NEXT_PUBLIC_TELEMETRY_DISABLED)'
        : 'enabled',
      privacyOptOut,
    });

    if (privacyOptOut) {
      console.info(
        '[analytics] custom events suppressed by globalPrivacyControl/doNotTrack',
      );
    }
  }, [environment, websiteId]);

  if (!websiteId) {
    return null;
  }

  const handleReady = () => {
    if (!isStatusLogEnabled || hasLoggedReady.current) {
      return;
    }
    hasLoggedReady.current = true;
    console.info('[analytics] tracker ready');
  };

  const handleError = () => {
    if (!isStatusLogEnabled || hasLoggedError.current) {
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
      src={getUmamiScriptSrc()}
      strategy="afterInteractive"
      data-website-id={websiteId}
      data-host-url={getUmamiUrl()}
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
