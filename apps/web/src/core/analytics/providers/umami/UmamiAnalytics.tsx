import Script from 'next/script';
import type { Environment } from '@/schemas/environment';

import { getUmamiScriptSrc, getUmamiUrl, getUmamiWebsiteId } from './config';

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
 */
export function UmamiAnalytics({ environment }: UmamiAnalyticsProps) {
  const websiteId = getUmamiWebsiteId();
  if (!websiteId) {
    return null;
  }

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
    />
  );
}
