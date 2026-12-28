/**
 * Manifest for the Egg Tower model pipeline.
 *
 * - `modelsDir`: runtime GLBs served by the app.
 * - `blenderFile`: master Blender project (one scene per model, named after
 *   the output GLB file without extension).
 *
 * The scripts in this folder drive Blender from Node; the Python that runs
 * inside Blender lives in `blender/*.py` and receives its job as JSON in the
 * `EGG_TOWER_JOB` environment variable.
 */
import { resolve } from 'node:path';

/** Package root, resolved from this script so cwd does not matter. */
const PACKAGE_ROOT = resolve(import.meta.dirname, '../..');

/** Directory (relative to the package root) that holds the exported GLBs. */
export const MODELS_RELATIVE_DIR = 'assets/dist/models';

/** Master Blender project, relative to the package root. */
export const BLENDER_PROJECT_RELATIVE_PATH = 'assets/source/models.blend';

/** Every model file the game expects, without the `.glb` extension. */
export const MODEL_NAMES = [
  'coop-l1',
  'coop-l2',
  'coop-l3',
  'barn-l1',
  'barn-l2',
  'barn-l3',
  'datacenter-l1',
  'datacenter-l2',
  'datacenter-l3',
  'datacenter-l4',
  'datacenter-l5',
  'silo-l1',
  'silo-l2',
  'silo-l3',
  // Cattle-area models keep their original `dairy-*` file names on disk.
  'dairy-l1',
  'dairy-l2',
  'dairy-l3',
  'bakery',
  'stand',
  'trash',
  'worker',
  'employee-l1',
  'employee-l2',
  'employee-l3',
  'employee-l4',
  'employee-l5',
  'customer-l1',
  'customer-l2',
  'customer-l3',
  'customer-l4',
  'weasel',
  'cow',
  'wheat',
  'harvester',
] as const;

/** Root object name each model file carries in the GLB/scene. */
const MODEL_ROOTS: Readonly<Record<string, string>> = {
  'coop-l1': 'coop',
  'coop-l2': 'coop',
  'coop-l3': 'coop',
  'barn-l1': 'barn',
  'barn-l2': 'barn',
  'barn-l3': 'barn',
  'datacenter-l1': 'datacenter',
  'datacenter-l2': 'datacenter',
  'datacenter-l3': 'datacenter',
  'datacenter-l4': 'datacenter',
  'datacenter-l5': 'datacenter',
  'silo-l1': 'silo',
  'silo-l2': 'silo',
  'silo-l3': 'silo',
  'dairy-l1': 'dairy',
  'dairy-l2': 'dairy',
  'dairy-l3': 'dairy',
  bakery: 'bakery',
  stand: 'stand',
  trash: 'trash',
  worker: 'worker',
  'employee-l1': 'employee',
  'employee-l2': 'employee',
  'employee-l3': 'employee',
  'employee-l4': 'employee',
  'employee-l5': 'employee',
  'customer-l1': 'customer',
  'customer-l2': 'customer',
  'customer-l3': 'customer',
  'customer-l4': 'customer',
  weasel: 'weasel',
  cow: 'cow',
  wheat: 'wheat',
  harvester: 'harvester',
};

export function getModelRootName(modelName: string): string {
  const root = MODEL_ROOTS[modelName];
  if (!root) {
    throw new Error(`Unknown Egg Tower model: ${modelName}`);
  }
  return root;
}

export function getModelsDir(): string {
  return resolve(PACKAGE_ROOT, MODELS_RELATIVE_DIR);
}

export function getBlenderProjectPath(): string {
  return resolve(PACKAGE_ROOT, BLENDER_PROJECT_RELATIVE_PATH);
}
