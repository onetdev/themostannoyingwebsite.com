import path from 'node:path';
import { copyEggTowerAssets } from '@maw/egg-tower/scripts/copy-assets';

const APP_DIR = path.resolve(import.meta.dirname, '..');
const OUTPUT_DIR = path.join(APP_DIR, 'public', 'assets', 'egg-tower');

copyEggTowerAssets({
  output: OUTPUT_DIR,
  remove: process.argv.includes('--remove'),
});
