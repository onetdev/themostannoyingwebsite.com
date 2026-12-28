import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { getLogger } from '@maw/logger';
import { Command } from 'commander';

const require = createRequire(import.meta.url);

const logger = getLogger().getSubLogger({
  pretty: {
    template: '{{dateIsoStr}} {{logLevelName}} ',
  },
  name: 'build-egg-tower-assets',
});

const WEB_APP_DIR = path.resolve(import.meta.dirname, '..');
const EGG_TOWER_ROOT = path.dirname(
  require.resolve('@maw/egg-tower/package.json'),
);
const SOURCE_DIR = path.join(EGG_TOWER_ROOT, 'assets', 'dist');
const DEFAULT_OUTPUT = path.join(WEB_APP_DIR, 'public', 'assets', 'egg-tower');

const program = new Command();

program
  .name('build-egg-tower-assets')
  .description(
    'Copy the GLB models and teasers owned by @maw/egg-tower into the web public directory',
  )
  .option(
    '-o, --output <path>',
    'Destination directory, relative to the web app or absolute',
    DEFAULT_OUTPUT,
  )
  .option('--remove', 'Remove the copied assets instead of creating them')
  .parse(process.argv);

const options = program.opts<{ output: string; remove?: boolean }>();
const outputPath = path.resolve(WEB_APP_DIR, options.output);

function main(): void {
  if (options.remove) {
    fs.rmSync(outputPath, { recursive: true, force: true });
    logger.info(`🧹 Removed '${outputPath}'.`);
    return;
  }

  if (!fs.existsSync(SOURCE_DIR)) {
    throw new Error(`Missing @maw/egg-tower assets directory: ${SOURCE_DIR}`);
  }

  logger.info(`🔄 Copying Egg Tower assets into '${outputPath}'...`);
  fs.rmSync(outputPath, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.cpSync(SOURCE_DIR, outputPath, { recursive: true });
  logger.info('✅ Done copying Egg Tower assets.');
}

try {
  main();
} catch (error) {
  logger.error(error instanceof Error ? error.message : 'Unknown error');
  process.exitCode = 1;
}
