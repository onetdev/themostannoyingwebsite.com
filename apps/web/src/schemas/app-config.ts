import * as z from 'zod';
import { AchievementsConfigSchema } from '@/features/achievements/schemas';
import { CaptchaConfigSchema } from '@/features/captcha/schemas';
import { DisruptionsConfigSchema } from '@/features/disruptions/schemas';
import { DonationConfigSchema } from '@/features/donation/schemas';
import { EditorialConfigSchema } from '@/features/editorial/schemas';
import { MarketingConfigSchema } from '@/features/marketing/schemas';
import { SubscriptionConfigSchema } from '@/features/subscription/schemas';
import { SupportConfigSchema } from '@/features/support/schemas';
import { AppThemeSchema } from './app-theme';
import { CommonConfigSchema } from './common-config';
import { DeploymentMetaSchema } from './deployment-meta';

export const AppConfigSchema = z.object({
  api: z.object({
    contentBaseUrl: z.url(),
  }),
  common: CommonConfigSchema,
  defaultColorScheme: AppThemeSchema,
  deploymentMeta: DeploymentMetaSchema,

  // Feature specific config
  achievements: AchievementsConfigSchema,
  captcha: CaptchaConfigSchema,
  disruptions: DisruptionsConfigSchema,
  editorial: EditorialConfigSchema,
  donation: DonationConfigSchema,
  marketing: MarketingConfigSchema,
  subscription: SubscriptionConfigSchema,
  support: SupportConfigSchema,
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
