import { inject, injectable } from 'inversify';
import { PlatformSymbols } from '@/platform/di/symbols';
import type { AppConfig } from '@/schemas/app-config';

/**
 * Stateless reader for the validated application config.
 *
 * Bound in the client-safe base container, so server services and the
 * client-reachable accessor share one injection path. The config is validated
 * once by `src/config/index.test.ts`; `getAll()` must not re-parse it.
 */
@injectable()
export class AppConfigService {
  @inject(PlatformSymbols.AppConfig)
  private config!: AppConfig;

  getAll(): AppConfig {
    return this.config;
  }

  getPublicUrl() {
    return this.config.deploymentMeta.publicUrl;
  }

  getDefaultColorScheme() {
    return this.config.defaultColorScheme;
  }

  getDeploymentMeta() {
    return this.config.deploymentMeta;
  }
}
