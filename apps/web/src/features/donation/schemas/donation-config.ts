import * as z from 'zod';

export const DonationConfigSchema = z.object({
  assets: z.object({
    beforeImage: z.string(),
    afterImage: z.string(),
  }),
  buyMeACoffeeUrl: z.string(),
  paypalUrl: z.string(),
  ethWallet: z.object({
    address: z.string(),
  }),
  btcWallet: z.object({
    network: z.string(),
    address: z.string(),
  }),
  alternativeOptionsUrl: z.string(),
});

export type DonationConfig = z.infer<typeof DonationConfigSchema>;
