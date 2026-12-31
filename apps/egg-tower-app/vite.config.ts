import { defineConfig } from 'vite';

// Local isolation harness for @maw/egg-tower. No Next.js, no app stores, no
// Content API: the game is mounted with in-memory sound state and the English
// bundle shipped by the package. Package assets are copied into `public/`
// before dev/build (`pnpm run assets:copy`), so Vite serves and bundles them
// exactly like any other static file.
export default defineConfig({
  build: {
    rolldownOptions: {
      onwarn(warning, warn) {
        // The harness is a client-only SPA, so React Server Component
        // directives ("use client") have no meaning here and Rolldown's
        // warning about stripped top-level directives is noise from both
        // package source and third-party node_modules.
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE') return;
        warn(warning);
      },
    },
  },
  server: {
    port: 3002,
    strictPort: true,
  },
});
