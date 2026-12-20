/**
 * Verifies every exported GLB parses with GLTFLoader and has non-empty bounds.
 * Run with: pnpm --filter @maw/web exec tsx scripts/egg-tower-model-export/verify-models.ts
 */
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const dir = resolve(process.cwd(), 'public/assets/egg-tower/models');

async function main() {
  const files = (await readdir(dir)).filter((name) => name.endsWith('.glb'));
  const loader = new GLTFLoader();
  let ok = 0;
  for (const file of files) {
    const buffer = await readFile(resolve(dir, file));
    const arrayBuffer = buffer.buffer.slice(
      buffer.byteOffset,
      buffer.byteOffset + buffer.byteLength,
    ) as ArrayBuffer;
    const gltf = await new Promise<{ scene: THREE.Group }>((res, rej) =>
      loader.parse(
        arrayBuffer,
        '',
        (result) => res(result as unknown as { scene: THREE.Group }),
        rej,
      ),
    );
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const size = box.getSize(new THREE.Vector3());
    const nonEmpty = size.x > 0.01 || size.y > 0.01 || size.z > 0.01;
    if (nonEmpty) ok += 1;
    console.log(
      `${file.padEnd(18)} ${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)}`,
    );
  }
  console.log(`Parsed ${ok}/${files.length} GLBs with non-empty bounds`);
  if (ok !== files.length) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
