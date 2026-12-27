import { defineConfig } from 'vite';

// Local isolation harness for @maw/egg-tower. No Next.js, no app stores, no
// Content API: the game is mounted with in-memory sound state and the English
// bundle shipped by the package.
export default defineConfig({
  server: {
    port: 3002,
  },
});
