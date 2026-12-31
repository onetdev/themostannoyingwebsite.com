import config from '@maw/config-jest/base';
import type { Config } from 'jest';

// ESM-only packages the test graph actually reaches: `@maw/ui-lib`'s barrel
// pulls in `@shadcn/react`, the package's own `useTranslations()` uses `use-intl`, and
// the last two are `use-intl` runtime dependencies.
const ESM_PACKAGES = [
  '@formatjs',
  '@shadcn',
  'intl-messageformat',
  'three',
  'use-intl',
].join('|');

const jestConfig: Config = {
  ...config,
  // Keep CSS mocks even without package-local CSS: the @maw/ui-lib barrel
  // pulls shared components with CSS-module imports into this test program.
  moduleNameMapper: {
    ...config.moduleNameMapper,
    '\\.module\\.css$': '<rootDir>/test/style-mock.ts',
    '\\.css$': '<rootDir>/test/style-mock.ts',
  },
  transformIgnorePatterns: [
    `/node_modules/(?!(\\.pnpm/)?(${ESM_PACKAGES}))`,
    '^.+\\.module\\.(css|sass|scss)$',
  ],
};

export default jestConfig;
