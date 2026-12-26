/**
 * Exports every scene of `assets-src/egg-tower/models.blend` to its own GLB
 * under `public/assets/egg-tower/models/`, one file per scene named after the
 * scene (`coop-l1` -> `coop-l1.glb`).
 *
 * Objects are stored with a `<scene>__` prefix in the .blend (Blender keeps
 * names unique per file); this wrapper's Python script
 * (`blender/export_models.py`) restores the original `egg_tower_node` names
 * while exporting so the GLB node names match what the runtime expects.
 *
 * Run with: pnpm --filter @maw/web run models:export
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

function main(): void {
  const projectPath = getBlenderProjectPath();
  if (!existsSync(projectPath)) {
    throw new Error(
      `Missing Blender project: ${projectPath}. Run \`pnpm --filter @maw/web run models:seed\` first.`,
    );
  }
  const modelsDir = getModelsDir();
  mkdirSync(modelsDir, { recursive: true });
  const models: ExportModel[] = MODEL_NAMES.map((name) => ({
    name,
    root: getModelRootName(name),
    output: join(modelsDir, `${name}.glb`),
  }));

  const result = runBlenderOrThrow({
    openFile: projectPath,
    script: SCRIPT_PATH,
    job: { models, expected: [...MODEL_NAMES] },
  });
  const lines = collectMarkedLines(result.stdout, 'EXPORTED');
  for (const line of lines) {
    console.log(`Exported ${line.replace(' ', ' (')} bytes)`);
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
