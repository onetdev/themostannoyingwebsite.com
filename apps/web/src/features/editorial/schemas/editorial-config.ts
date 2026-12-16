import * as z from 'zod';

export const EditorialConfigSchema = z.object({
  assets: z.object({
    articleCoverPlaceholder: z.string(),
  }),
});

export type EditorialConfig = z.infer<typeof EditorialConfigSchema>;
