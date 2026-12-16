# Typescript Config

This package provides a set of TypeScript configuration files for various environments, including React and Next.js. It is extended from a package's `tsconfig.json` to simplify TypeScript project setup.

## Installation

### 1. Install dependencies

`@maw/config-ts` is a private workspace package, so reference it with the
workspace protocol:

```json
{
  "devDependencies": {
    "@maw/config-ts": "workspace:*",
    "typescript": "catalog:"
  }
}
```

### 2. Add `tsconfig`

Then add `tsconfig.json` to your package or project root.

```json
{
  "extends": "@maw/config-ts/configs/base.json",
  "compilerOptions": {
    "baseUrl": "."
  }
}
```
> **Important!** You might be enticed to remove `baseUrl` from `compilerOptions`, but it is actually required by the path aliasing that comes with the base config.

### 3. Set proper extend target

Replace `configs/base.json` in `tsconfig.json` with any of the following:

- `configs/base.json`: Base configuration for TypeScript projects.
- `configs/next-js.json`: Configuration for Next.js projects.
- `configs/react-library.json`: Configuration for React projects.
