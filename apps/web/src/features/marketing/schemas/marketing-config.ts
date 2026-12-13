import * as z from 'zod';
import { LocaleResourceSchema } from '@/schemas/locale-resource';

export const MarketingConfigSchema = z.object({
  assets: z.object({
    dilfFlapsAd: z.string(),
    wanAPhoneAd: z.union([z.string(), LocaleResourceSchema]),
    dilfFullImage: z.string(),
    hotThings: z.object({
      placeholder: z.string(),
      vtt: z.union([z.string(), LocaleResourceSchema]),
    }),
  }),
});

export type MarketingConfig = z.infer<typeof MarketingConfigSchema>;
