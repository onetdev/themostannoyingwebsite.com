import Script from 'next/script';

import { getUmamiScriptSrc, getUmamiUrl, getUmamiWebsiteId } from './config';

export interface UmamiAnalyticsProps {
  /**
   * Deployment environment (`production`, `preview`, `development`). Umami's
   * dashboard can filter by tag, which keeps preview and local traffic
   * separable from production while still sharing one website ID.
   */
  tag?: string;
}

/**
 * Loads the self-hosted Umami tracker once per document.
 *
 * Analytics is optional: without `NEXT_PUBLIC_UMAMI_WEBSITE_ID` the component
 * renders nothing and the telemetry sink is not mounted. Pageviews are left to
 * Umami's auto tracking; the tracker config below strips query strings and
 * hashes from the reported URL and enables its Core Web Vitals collection.
 */
export function UmamiAnalytics({ tag }: UmamiAnalyticsProps) {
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
      data-tag={tag}
    />
  );
}
