/**
 * Self-hosted Umami analytics configuration (ADR 43).
 *
 * The URL is optional and falls back to the project instance; the website ID is
 * the enable switch. When it is missing, neither the tracker script nor the
 * telemetry sink is mounted, so a misconfigured deployment stays silent instead
 * of sending events to an unknown website.
 */
export const DEFAULT_UMAMI_URL = 'https://stats.themostannoyingwebsite.com';

function normalizeUrl(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }

  return trimmed.replace(/\/+$/, '');
}

export function getUmamiWebsiteId(): string | undefined {
  const value = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim();
  return value || undefined;
}

export function isUmamiConfigured(): boolean {
  return getUmamiWebsiteId() !== undefined;
}

export function getUmamiUrl(): string {
  return normalizeUrl(process.env.NEXT_PUBLIC_UMAMI_URL) ?? DEFAULT_UMAMI_URL;
}

export function getUmamiScriptSrc(): string {
  return `${getUmamiUrl()}/script.js`;
}
