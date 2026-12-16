# UI Documentation app

A regular [Storybook](https://storybook.js.org/) application that hosts the `@maw/ui-lib` stories and design-system documentation.

**Please note** that with `@maw/ui-lib` the goal is to keep the documentation close to their definition rather than having them detached in this repo. Stories live next to their components (`packages/ui-lib/src/components/**/*.stories.tsx`) and the Foundations pages live in `packages/ui-lib/src/docs`.

## Running

You can run `pnpm dev` for development version and `pnpm build` for creating a production bundle.

## Theming

The toolbar exposes the same three-state preference as the app:

- **System** (default) resolves `prefers-color-scheme` and listens for OS changes.
- **Light** / **Dark** force the scheme.

Like the app, the preview always writes a concrete `data-theme="light"` or `data-theme="dark"` to `<html>` (see ADR 38); the theme is never `"system"` in the DOM. The Storybook manager chrome and MDX/docs pages follow the same resolved scheme. A story can pin a scheme with `parameters.themes.themeOverride` (or a `theme` global).

The preview loads the local Inter variable font (`@fontsource-variable/inter`) so typography matches the app without a network request.

## Maintenance

You can upgrade Storybook by running `pnpm dlx storybook@latest upgrade`

**TypeScript side-by-side setup:** the monorepo compiles with TypeScript 7 (`@typescript/native`, which provides the `tsc` binary in this workspace). Storybook 11's docgen currently needs the TypeScript 6 compiler API to populate Controls and docs args tables, so this package aliases `typescript` to `@typescript/typescript6` while keeping `@typescript/native` for `tsc`. Keep both entries when updating TypeScript until Storybook supports TypeScript 7.1+ docgen.

### Want to add new story sources?

Check out `./.storybook/main.ts > config.stories` for more info.

### Adding component stories

Co-locate a `*.stories.tsx` file next to the component and import it with a relative path. Use the existing hierarchy (`Atoms/...`, `Molecules/...`, `Organisms/...`) and tag it with `tags: ['autodocs']`. Components that accept user-facing strings should take them through props rather than depending on app i18n; the app bridges translations at the call site.
