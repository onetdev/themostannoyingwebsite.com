import config from '@maw/config-jest/base';
import type { Config } from 'jest';

// ESM-only dependencies that Jest must transpile when the package pulls in
// `@maw/ui-lib` source (kept in sync with `apps/web/jest.config.ts`).
const ESM_PACKAGES = [
  '@base-ui',
  '@formatjs',
  '@inversifyjs',
  '@shadcn',
  '@tanstack',
  'dom-serializer',
  'domelementtype',
  'domhandler',
  'domutils',
  'emittery',
  'entities',
  'htmlparser2',
  'inversify',
  'ky',
  'marked',
  'sanitize-html',
  'tslog',
].join('|');

const jestConfig: Config = {
  ...config,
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
