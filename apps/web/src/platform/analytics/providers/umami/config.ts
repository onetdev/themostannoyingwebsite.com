import { type AppEnvironment, DEFAULT_UMAMI_URL, env } from '@/config/env';

export { DEFAULT_UMAMI_URL };

export function getUmamiWebsiteId(
  environment: AppEnvironment = env,
): string | undefined {
  return environment.umami.websiteId;
}

export function isUmamiConfigured(environment: AppEnvironment = env): boolean {
  return getUmamiWebsiteId(environment) !== undefined;
}

export function getUmamiUrl(environment: AppEnvironment = env): string {
  return environment.umami.url;
}

export function getUmamiScriptSrc(environment: AppEnvironment = env): string {
  return `${getUmamiUrl(environment)}/script.js`;
}
