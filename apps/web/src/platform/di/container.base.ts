import { createContentClient } from '@maw/content-sdk/client';
import type { Container } from 'inversify';
import { config } from '@/config';
import { AppConfigService } from '@/config/AppConfigService';
import { AchievementBankService } from '@/features/achievements/services';
import { DI as DIAchievements } from '@/features/achievements/types';
import { FakeAuthRepository } from '@/features/auth/repositories';
import { AuthService } from '@/features/auth/services';
import { DI as DIAuth } from '@/features/auth/types';
import { DonationService } from '@/features/donation/services';
import { DI as DIDonation } from '@/features/donation/types';
import { SubscriptionPlansService } from '@/features/subscription/services';
import { DI as DISubscription } from '@/features/subscription/types';
import { PlatformSymbols } from '@/platform/di/symbols';
import { HttpClient } from '@/platform/http/HttpClient';
import { AppService } from '@/services/AppService';

/**
 * Registers the client-safe bindings shared by the browser and server
 * containers.
 *
 * Every service registered here must be importable from the client bundle.
 * Anything that `import 'server-only'` belongs in `container.server.ts`
 * instead, so it never reaches the browser.
 */
export function configureBaseContainer(container: Container) {
  container.bind(PlatformSymbols.HttpClient).to(HttpClient).inSingletonScope();
  container.bind(PlatformSymbols.AppConfig).toConstantValue(config);
  container
    .bind(PlatformSymbols.AppConfigService)
    .to(AppConfigService)
    .inSingletonScope();
  container
    .bind(PlatformSymbols.ContentApiClient)
    .toDynamicValue(() =>
      createContentClient({ baseUrl: config.api.contentBaseUrl }),
    )
    .inSingletonScope();
  container.bind(PlatformSymbols.AppService).to(AppService).inSingletonScope();
  container
    .bind(DISubscription.SubscriptionPlansService)
    .to(SubscriptionPlansService)
    .inSingletonScope();
  container
    .bind(DIAuth.AuthRepository)
    .to(FakeAuthRepository)
    .inSingletonScope();
  container.bind(DIAuth.AuthService).to(AuthService).inSingletonScope();
  container
    .bind(DIAchievements.AchievementBankService)
    .to(AchievementBankService)
    .inSingletonScope();
  container
    .bind(DIDonation.DonationService)
    .to(DonationService)
    .inSingletonScope();
}
