import { existsSync } from 'node:fs';

/** Protects the authored Blender master from an accidental seed rebuild. */
export function assertSeedOutputAvailable(
  outputPath: string,
  force: boolean,
): void {
  if (force || !existsSync(outputPath)) {
    return;
  }
  throw new Error(
    `Refusing to overwrite existing Blender project: ${outputPath}. ` +
      'Pass --force only if you intend to replace it from the shipped GLBs.',
  );
}
