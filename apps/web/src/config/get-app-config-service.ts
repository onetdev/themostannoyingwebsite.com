import { getClientDependencyContainer } from '@/platform/di/client';
import { PlatformSymbols } from '@/platform/di/symbols';
import type { AppConfigService } from './AppConfigService';

/**
 * Dependency-free accessor for the stateless config reader.
 *
 * It resolves through the client-safe base container, so client-reachable
 * components (for example the footer reachable from `error.tsx`) never pull the
 * server-only container or construct a service by hand.
 */
export function getAppConfigService(): AppConfigService {
  return getClientDependencyContainer().get<AppConfigService>(
    PlatformSymbols.AppConfigService,
  );
}
