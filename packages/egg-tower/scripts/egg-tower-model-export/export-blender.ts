/**
 * Exports every scene of `assets/source/models.blend` to its own GLB
 * under `assets/dist/models/`, one file per scene named after the
 * scene (`coop-l1` -> `coop-l1.glb`).
 *
 * Objects are stored with a `<scene>__` prefix in the .blend (Blender keeps
 * names unique per file); this wrapper's Python script
 * (`blender/export_models.py`) restores the original `egg_tower_node` names
 * while exporting so the GLB node names match what the runtime expects.
 *
 * Every mesh gets a Cycles-baked per-vertex ambient-occlusion pass written
 * into its glTF `COLOR_0` (`blender/vertex_ao.py`), which the runtime
 * multiplies into the toon diffuse. Pass `--no-ao` to export without baking.
 *
 * Run with: pnpm --filter @maw/egg-tower run models:export
 */
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectMarkedLines, runBlenderOrThrow } from './blender-runner';
import {
  getBlenderProjectPath,
  getModelRootName,
  getModelsDir,
  MODEL_NAMES,
} from './model-manifest';

interface ExportModel {
  name: string;
  root: string;
  output: string;
}

const SCRIPT_PATH = fileURLToPath(
  new URL('./blender/export_models.py', import.meta.url),
);

/**
 * Defaults for the baked vertex AO pass. Distance is in world units (1 unit =
 * 1 tile); `floor` is the darkest AO multiplier (kept high so the banded toon
 * shading still reads), and `excludedMaterials` are authored glow parts that
 * must stay bright when lit.
 */
export const VERTEX_AO_SETTINGS = {
  distance: 1.5,
  samples: 24,
  floor: 0.55,
  exponent: 0.8,
  excludedMaterials: ['datacenterGlassLit', 'kitchenFire', 'datacenterAntenna'],
} as const;

function main(): void {
  const projectPath = getBlenderProjectPath();
  if (!existsSync(projectPath)) {
    throw new Error(
      `Missing Blender project: ${projectPath}. Run \`pnpm --filter @maw/egg-tower run models:seed\` first.`,
    );
  }
  const modelsDir = getModelsDir();
  mkdirSync(modelsDir, { recursive: true });
  const models: ExportModel[] = MODEL_NAMES.map((name) => ({
    name,
    root: getModelRootName(name),
    output: join(modelsDir, `${name}.glb`),
  }));
  const bakeAo = !process.argv.includes('--no-ao');

  const result = runBlenderOrThrow({
    openFile: projectPath,
    script: SCRIPT_PATH,
    job: {
      models,
      expected: [...MODEL_NAMES],
      ao: bakeAo ? VERTEX_AO_SETTINGS : false,
    },
  });
  const lines = collectMarkedLines(result.stdout, 'EXPORTED');
  for (const line of lines) {
    console.log(`Exported ${line.replace(' ', ' (')} bytes)`);
  }
  const baked = collectMarkedLines(result.stdout, 'BAKED');
  if (baked.length > 0) {
    console.log(
      `Baked vertex AO into ${baked.length}/${MODEL_NAMES.length} models`,
    );
  }

  // Fail when the output directory holds GLBs that are not in the manifest.
  const expectedFiles = new Set(MODEL_NAMES.map((name) => `${name}.glb`));
  const unexpected = readdirSync(modelsDir)
    .filter((file) => file.endsWith('.glb') && !expectedFiles.has(file))
    .sort();
  if (unexpected.length > 0) {
    throw new Error(
      `Unexpected GLB files in ${modelsDir}: ${unexpected.join(', ')}`,
    );
  }
  const totalBytes = [...expectedFiles].reduce(
    (sum, file) => sum + statSync(join(modelsDir, file)).size,
    0,
  );
  console.log(
    `Exported ${expectedFiles.size} GLBs (${(totalBytes / 1024).toFixed(1)} KiB) to ${modelsDir}`,
  );
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
