import type * as SentrySdkModule from '@sentry/nextjs';
import deploymentMeta from '@/root/public/deployment-meta.json' with {
  type: 'json',
};

type SentrySdk = typeof SentrySdkModule;

/**
 * The Sentry browser SDK is ~170 KB of the client bundle and nothing on the
 * critical path needs it: error reporting and telemetry breadcrumbs are only
 * consumed once something has already gone wrong.
 *
 * Every call site therefore goes through this module, which imports the SDK
 * lazily and initializes it exactly once. Trade-off: errors raised before the
 * first call is made (i.e. before hydration finishes) are not reported. See
 * `loadSentryClientWhenIdle` for when we ask for it.
 */
let clientPromise: Promise<SentrySdk> | undefined;
let initialized = false;

function initialize(Sentry: SentrySdk): void {
  if (initialized) {
    return;
  }

  initialized = true;

  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_CLIENT_DSN,

    environment: deploymentMeta.environment,
    release: deploymentMeta.release ?? undefined,
    tracesSampleRate: 1,

    debug: false,
    enabled: process.env.NEXT_PUBLIC_SENTRY_ENABLED !== 'false',

    // The telemetry layer adds semantic interaction breadcrumbs. Sentry's
    // default DOM integration would add a second, less contextual click for the
    // same action and evict the useful trail from the 100-entry buffer.
    beforeBreadcrumb(breadcrumb) {
      return breadcrumb.category === 'ui.click' ? null : breadcrumb;
    },
  });
}

/**
 * Loads and initializes the Sentry browser SDK. Safe and idempotent: the
 * returned promise is shared by every caller.
 */
export function loadSentryClient(): Promise<SentrySdk> {
  clientPromise ??= import('@sentry/nextjs').then((Sentry) => {
    initialize(Sentry);
    return Sentry;
  });

  return clientPromise;
}

/**
 * Warms up the Sentry SDK once the browser is idle, so real errors are reported
 * without paying for the download during hydration.
 */
export function loadSentryClientWhenIdle(): void {
  const warmUp = (): void => {
    void loadSentryClient();
  };

  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(warmUp, { timeout: 5_000 });
    return;
  }

  setTimeout(warmUp, 3_000);
}

export function captureClientException(
  error: unknown,
  captureContext?: Parameters<SentrySdk['captureException']>[1],
): void {
  void loadSentryClient().then((Sentry) => {
    Sentry.captureException(error, captureContext);
  });
}

export function addClientBreadcrumb(
  breadcrumb: Parameters<SentrySdk['addBreadcrumb']>[0],
): void {
  void loadSentryClient().then((Sentry) => {
    Sentry.addBreadcrumb(breadcrumb);
  });
}

export function setClientTag(key: string, value: string): void {
  void loadSentryClient().then((Sentry) => {
    Sentry.setTag(key, value);
  });
}

export function captureRouterTransition(
  href: string,
  navigationType: string,
): void {
  void loadSentryClient().then((Sentry) => {
    Sentry.captureRouterTransitionStart(href, navigationType);
  });
}
