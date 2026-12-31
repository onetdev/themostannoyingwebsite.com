import fs from 'node:fs';
import path from 'node:path';

const SOURCE_DIR = path.resolve(import.meta.dirname, '../assets/dist');

export interface CopyEggTowerAssetsOptions {
  /** Absolute destination owned by the host application. */
  output: string;
  /** Remove the destination without copying new assets. */
  remove?: boolean;
}

/** Copies the package's runtime assets into a host-owned public directory. */
export function copyEggTowerAssets({
  output,
  remove = false,
}: CopyEggTowerAssetsOptions): void {
  if (remove) {
    fs.rmSync(output, { recursive: true, force: true });
    return;
  }
  if (!fs.existsSync(SOURCE_DIR)) {
    throw new Error(`Missing @maw/egg-tower assets directory: ${SOURCE_DIR}`);
  }

  fs.rmSync(output, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.cpSync(SOURCE_DIR, output, { recursive: true });
}
