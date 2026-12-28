/**
 * Runs a Blender Python script file headlessly.
 *
 * Blender executes Python inside its own process, so the scripts live as
 * `.py` files under `scripts/egg-tower-model-export/blender/` and are passed
 * via `--python`. Job parameters travel in the `EGG_TOWER_JOB` env variable
 * as JSON so the scripts do not need to be templated.
 */
import { spawnSync } from 'node:child_process';

export interface BlenderRunOptions {
  /** Location of the Blender binary. Defaults to `blender` on PATH. */
  binary?: string;
  /** `--factory-startup` avoids loading the user's Blender preferences. */
  factoryStartup?: boolean;
  /** Path to a `.blend` file to open (or save, inside the script). */
  openFile?: string;
  /** Path to the Python script to run inside Blender. */
  script: string;
  /** JSON-serialisable job config passed as `EGG_TOWER_JOB`. */
  job?: unknown;
  /** Extra environment variables for the Blender process. */
  env?: Record<string, string | undefined>;
}

export interface BlenderRunResult {
  status: number;
  stdout: string;
  stderr: string;
}

export function runBlender(options: BlenderRunOptions): BlenderRunResult {
  const args = ['--background'];
  if (options.factoryStartup) {
    args.push('--factory-startup');
  }
  if (options.openFile) {
    args.push(options.openFile);
  }
  args.push('--python', options.script);
  const env = { ...process.env, ...options.env };
  if (options.job !== undefined) {
    env.EGG_TOWER_JOB = JSON.stringify(options.job);
  }
  const result = spawnSync(options.binary ?? 'blender', args, {
    encoding: 'utf8',
    env,
    maxBuffer: 32 * 1024 * 1024,
  });
  if (result.error) {
    throw new Error(
      `Could not start Blender (${options.binary ?? 'blender'}). Install Blender and make sure it is on PATH: ${result.error.message}`,
    );
  }
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}

/** Extracts lines with a marker prefix from Blender output. */
export function collectMarkedLines(output: string, marker: string): string[] {
  return output
    .split(/\r?\n/)
    .filter((line) => line.startsWith(marker))
    .map((line) => line.slice(marker.length).trim());
}

/**
 * Runs Blender and throws with its output when the script fails.
 * Blender exits 0 even when a Python exception is raised unless the script
 * calls `sys.exit(1)`, so the scripts do that explicitly.
 */
export function runBlenderOrThrow(
  options: BlenderRunOptions,
): BlenderRunResult {
  const result = runBlender(options);
  if (result.status !== 0) {
    throw new Error(
      `Blender failed (exit ${result.status}).\n--- stdout ---\n${result.stdout}\n--- stderr ---\n${result.stderr}`,
    );
  }
  return result;
}
