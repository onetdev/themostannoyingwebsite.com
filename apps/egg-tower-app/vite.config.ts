import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const require = createRequire(import.meta.url);
const EGG_TOWER_ROOT = path.dirname(
  require.resolve('@maw/egg-tower/package.json'),
);
const ASSETS_DIR = path.join(EGG_TOWER_ROOT, 'assets', 'dist');
const PUBLIC_BASE = '/assets/egg-tower/';

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.glb': 'model/gltf-binary',
  '.mp4': 'video/mp4',
  '.webp': 'image/webp',
};

function resolveAsset(url: string): string | undefined {
  const pathname = new URL(url, 'http://localhost').pathname;
  if (!pathname.startsWith(PUBLIC_BASE)) return undefined;
  const relative = decodeURIComponent(pathname.slice(PUBLIC_BASE.length));
  const resolved = path.resolve(ASSETS_DIR, relative);
  if (
    resolved !== ASSETS_DIR &&
    !resolved.startsWith(`${ASSETS_DIR}${path.sep}`)
  ) {
    return undefined;
  }
  return resolved;
}

/**
 * Serves `/assets/egg-tower/**` from the package's `assets/dist` directory in
 * dev and copies the same directory into `<outDir>/assets/egg-tower` on build.
 * Vite's `publicDir` can only mount a directory at the site root, so the
 * package assets are appended under their route prefix by this plugin.
 */
function eggTowerAssets(): Plugin {
  let outDir = '';
  return {
    name: 'egg-tower-assets',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const asset = resolveAsset(request.url ?? '');
        if (!asset) return next();
        fs.stat(asset, (error, stats) => {
          if (error || !stats.isFile()) return next();
          response.setHeader(
            'Content-Type',
            CONTENT_TYPES[path.extname(asset).toLowerCase()] ??
              'application/octet-stream',
          );
          response.setHeader('Content-Length', stats.size);
          fs.createReadStream(asset).pipe(response);
        });
      });
    },
    closeBundle() {
      const destination = path.join(outDir, 'assets', 'egg-tower');
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.cpSync(ASSETS_DIR, destination, { recursive: true });
    },
  };
}

// Local isolation harness for @maw/egg-tower. No Next.js, no app stores, no
// Content API: the game is mounted with in-memory sound state and the English
// bundle shipped by the package.
export default defineConfig({
  publicDir: false,
  plugins: [eggTowerAssets()],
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
  },
});
