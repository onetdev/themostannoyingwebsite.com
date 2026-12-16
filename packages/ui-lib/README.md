# UI Library

Contains all the higher-level components without direct dependency on Next.js — _while still leveraging Tailwind CSS_. This package also contains Storybook entries, but it is not responsible for hosting the Storybook GUI itself.

## Installation

### 1. Add the package

`@maw/ui-lib` is a private workspace package. Reference it with the workspace
protocol from the consuming package:

```json
{
  "dependencies": {
    "@maw/ui-lib": "workspace:*"
  }
}
```

### 2. Configuring Tailwind CSS

Depending on your environment, you may need to configure Tailwind to recognize the source files in this package.

## Storybook documentation

Stories are co-located with their components as `*.stories.tsx` (or
`*.stories.ts`) and tagged with `autodocs`. Keep them under the `Atoms/`,
`Molecules/` and `Organisms/` hierarchy, using relative imports from the
component file. Design-system Foundations pages (overview, theming,
typography, layout, effects) live in `src/docs/*.mdx`.

Run the Storybook host with:

```bash
pnpm --filter @maw/ui-docs dev
```

The preview exposes System / Light / Dark themes and resolves `system` before
writing a concrete `data-theme` to `<html>`, matching the app.

## Troubleshooting

### Styles not being applied?

If styles are missing and you are not seeing any errors, the Tailwind CSS static analyzer might not be scanning this package's source files. You can add the following to your `global.css` or equivalent:

```css
@import "@maw/ui-lib/global.css";

@source "../node_modules/@maw/ui-lib/src";
@source "./";
```

[Read more about detecting classes in source files](https://tailwindcss.com/docs/detecting-classes-in-source-files)
