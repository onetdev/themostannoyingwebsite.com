import { AppConfigSchema } from '@/schemas/app-config';
import { config } from './index';

describe('app config', () => {
  it('matches the runtime schema', () => {
    expect(() => AppConfigSchema.parse(config)).not.toThrow();
  });
});
