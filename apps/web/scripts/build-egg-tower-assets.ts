import path from 'node:path';
import { copyEggTowerAssets } from '@maw/egg-tower/scripts/copy-assets';
import { getLogger } from '@maw/logger';
import { Command } from 'commander';

const logger = getLogger().getSubLogger({
  pretty: {
    template: '{{dateIsoStr}} {{logLevelName}} ',
  },
  name: 'build-egg-tower-assets',
});

const WEB_APP_DIR = path.resolve(import.meta.dirname, '..');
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
    copyEggTowerAssets({ output: outputPath, remove: true });
    logger.info(`🧹 Removed '${outputPath}'.`);
    return;
  }

  logger.info(`🔄 Copying Egg Tower assets into '${outputPath}'...`);
  copyEggTowerAssets({ output: outputPath });
  logger.info('✅ Done copying Egg Tower assets.');
}

try {
  main();
} catch (error) {
  logger.error(error instanceof Error ? error.message : 'Unknown error');
  process.exitCode = 1;
}
