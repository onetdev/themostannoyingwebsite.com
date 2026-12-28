import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const APP_DIR = path.resolve(import.meta.dirname, '..');
const EGG_TOWER_ROOT = path.dirname(
  require.resolve('@maw/egg-tower/package.json'),
);
const SOURCE_DIR = path.join(EGG_TOWER_ROOT, 'assets', 'dist');
const OUTPUT_DIR = path.join(APP_DIR, 'public', 'assets', 'egg-tower');

if (process.argv.includes('--remove')) {
  fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
} else {
  fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(OUTPUT_DIR), { recursive: true });
  fs.cpSync(SOURCE_DIR, OUTPUT_DIR, { recursive: true });
}
