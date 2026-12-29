/**
 * True while the library runs under a development bundler (Vite dev server,
 * Next dev or Jest). Both bundlers statically replace `process.env.NODE_ENV`,
 * so production builds constant-fold this to `false` and dead-code-eliminate
 * dev-only recovery paths.
 */
export function isDevelopmentMode(): boolean {
  return process.env.NODE_ENV !== 'production';
}
