# Jest preset

So having a shared JEST preset is painful but also useful. So we have to make a decision on how to use it.

## Installation

In order to use the shared JEST config you will need to do the following steps in the package that you are working on:

### 1. Install dependencies

This needs quite a few dev dependencies. `@maw/config-jest` is a private
workspace package, so reference it with the workspace protocol. Keep the
`catalog:` versions since we use pnpm's workspace catalog to keep versions synced
across the monorepo.

```json
{
  "devDependencies": {
    "@maw/config-jest": "workspace:*",
    "@types/jest": "catalog:",
    "jest": "catalog:",
    "typescript": "catalog:"
  }
}
```

### 2. Add config

Add `jest.config.ts` to the root of your package with the following content:

```ts
import config from '@maw/config-jest/base';
export default config;
```

### 3. Add typescript config

Follow the installation steps of `@maw/config-ts` package to add the typescript config to your package.
