/**
 * Exports the Egg Tower farm map SVG from the runtime tile layout.
 *
 * Usage:
 *   tsx ./scripts/egg-tower-map-export.ts            # write assets/map.svg
 *   tsx ./scripts/egg-tower-map-export.ts --check    # fail if the asset drifts
 *
 * The document and SVG renderer are pure modules under `src/features/
 * egg-tower/map`, so tests can exercise them without touching the filesystem
 * and the runtime layout remains the only coordinate source.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { Command } from 'commander';

import { buildFarmMapDocument } from '@/features/egg-tower/map/map-document';
import {
  getMapGeometry,
  renderFarmMapSvg,
} from '@/features/egg-tower/map/map-svg';

const DEFAULT_OUTPUT = path.join(
  process.cwd(),
  'src/features/egg-tower/assets/map.svg',
);

const program = new Command();

program
  .name('egg-tower-map-export')
  .description('Generate the Egg Tower farm map SVG from the runtime layout')
  .option('-o, --output <path>', 'SVG output path', DEFAULT_OUTPUT)
  .option(
    '-c, --check',
    'Verify the checked-in SVG matches the runtime layout instead of writing it',
  )
  .parse(process.argv);

const options = program.opts<{ output: string; check: boolean }>();

async function main(): Promise<number> {
  const document = buildFarmMapDocument();
  const svg = renderFarmMapSvg(document);
  const geometry = getMapGeometry(document);
  const summary = `${document.cells.length} cells · ${document.pathCount} dirt paths · ${geometry.width}×${geometry.height} px`;

  if (options.check) {
    let existing: string;
    try {
      existing = await fs.readFile(options.output, 'utf8');
    } catch {
      console.error(`map --check: missing ${options.output}`);
      return 1;
    }
    if (existing !== svg) {
      console.error(
        `map --check: ${options.output} is stale; run the exporter without --check`,
      );
      return 1;
    }
    console.log(`map --check: up to date (${summary})`);
    return 0;
  }

  await fs.mkdir(path.dirname(options.output), { recursive: true });
  await fs.writeFile(options.output, svg, 'utf8');
  console.log(`wrote ${options.output} (${summary})`);
  return 0;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
