import 'server-only';

import type { ContentApiClient } from '@maw/content-sdk';
import { getDependencyContainer } from './index';
import { PlatformSymbols } from './symbols';

/**
 * Resolves the shared Content API client from the server container.
 *
 * Server components, route loaders and server-only helpers should use this
 * instead of constructing a client. Client code receives the same singleton
 * through `useInjection(PlatformSymbols.ContentApiClient)`.
 */
export function getServerContentApiClient(): ContentApiClient {
  return getDependencyContainer().get<ContentApiClient>(
    PlatformSymbols.ContentApiClient,
  );
}
