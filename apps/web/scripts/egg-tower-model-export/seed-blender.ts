/**
 * Seeds `assets-src/egg-tower/models.blend` from the GLBs currently shipped in
 * `public/assets/egg-tower/models/`.
 *
 * One Blender scene is created per model, named after the GLB file stem
 * (`coop-l1`, `worker`, ...). Blender keeps object names unique across the
 * whole file, so imported objects are stored as `<scene>__<node name>` and
 * remember their real node name in the `egg_tower_node` custom property.
 * `export-blender.ts` restores those names while exporting.
 *
 * The Blender work lives in `blender/seed_models.py`; this wrapper only
 * validates inputs and reports the result.
 *
 * Run with: pnpm --filter @maw/web run models:seed
 */
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runBlenderOrThrow } from './blender-runner';
import {
  getBlenderProjectPath,
  getModelRootName,
  getModelsDir,
  MODEL_NAMES,
} from './model-manifest';

interface SeedModel {
  name: string;
  root: string;
  source: string;
}

const SCRIPT_PATH = fileURLToPath(
  new URL('./blender/seed_models.py', import.meta.url),
);

function main(): void {
  const modelsDir = getModelsDir();
  const outputPath = getBlenderProjectPath();
  const models: SeedModel[] = MODEL_NAMES.map((name) => {
    const source = join(modelsDir, `${name}.glb`);
    if (!existsSync(source)) {
      throw new Error(`Missing source GLB: ${source}`);
    }
    return { name, root: getModelRootName(name), source };
  });
  const result = runBlenderOrThrow({
    factoryStartup: true,
    script: SCRIPT_PATH,
    job: { models, output: outputPath },
  });
  const seeded = result.stdout
    .split(/\r?\n/)
    .filter((line) => line.startsWith('SEEDED') || line.startsWith('SAVED'));
  for (const line of seeded) {
    console.log(line);
  }
  mkdirSync(dirname(outputPath), { recursive: true });
  console.log(`Seeded ${models.length} models into ${outputPath}`);
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
