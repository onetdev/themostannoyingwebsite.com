// This file configures the initialization of Sentry on the client.
// The config you add here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import { logConsoleSignature } from '@/platform/observability/console-signature';
import {
  captureRouterTransition,
  loadSentryClientWhenIdle,
} from '@/platform/observability/sentry-client';

// The SDK is deferred instead of imported here on purpose: it is ~170 KB and
// only matters once something breaks. See `sentry-client.ts`.
loadSentryClientWhenIdle();

export function onRouterTransitionStart(
  href: string,
  navigationType: string,
): void {
  captureRouterTransition(href, navigationType);
}

logConsoleSignature();
