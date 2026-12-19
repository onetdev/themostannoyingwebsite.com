/**
 * Generates the minimal Egg Tower proof GLB model (a low-poly worker) so the
 * GLTFLoader pipeline has a committed asset to load. Run with:
 *   pnpm exec tsx scripts/build-egg-tower-models.ts
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const OUTPUT = resolve(
  process.cwd(),
  'public/assets/egg-tower/models/worker.glb',
);

function addBox(
  parent: THREE.Object3D,
  color: number,
  size: [number, number, number],
  position: [number, number, number],
) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    new THREE.MeshStandardMaterial({ color, flatShading: true }),
  );
  mesh.position.set(...position);
  mesh.name = 'worker-part';
  parent.add(mesh);
}

function buildWorker(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'worker';
  // Torso and apron.
  addBox(root, 0x4f86d6, [0.46, 0.62, 0.36], [0, 0.88, 0]);
  addBox(root, 0x2f5f9e, [0.48, 0.18, 0.38], [0, 0.56, 0]);
  // Head, hair and straw hat.
  addBox(root, 0xf0c9a0, [0.44, 0.46, 0.42], [0, 1.52, 0]);
  addBox(root, 0x5a3d28, [0.44, 0.3, 0.42], [0, 1.62, -0.06]);
  addBox(root, 0xe9c46a, [0.62, 0.05, 0.62], [0, 1.71, 0]);
  addBox(root, 0xe9c46a, [0.36, 0.18, 0.36], [0, 1.83, 0]);
  // Arms and legs.
  for (const side of [-1, 1]) {
    addBox(root, 0x4f86d6, [0.15, 0.62, 0.15], [side * 0.28, 0.83, 0]);
    addBox(root, 0xf0c9a0, [0.15, 0.15, 0.15], [side * 0.28, 0.49, 0]);
    addBox(root, 0x2f5f9e, [0.19, 0.56, 0.22], [side * 0.13, 0.31, 0]);
    addBox(root, 0x4a3424, [0.2, 0.09, 0.3], [side * 0.13, 0.035, 0.045]);
  }
  return root;
}

function buildIdleClip(): THREE.AnimationClip {
  return new THREE.AnimationClip('idle', 1.2, [
    new THREE.NumberKeyframeTrack('.position[y]', [0, 0.6, 1.2], [0, 0.03, 0]),
  ]);
}

// GLTFExporter's binary path uses the browser FileReader; provide the tiny
// slice Node needs so the generator can run headlessly.
function installFileReaderPolyfill(): void {
  const globalScope = globalThis as unknown as {
    FileReader?: new () => {
      result: ArrayBuffer | null;
      onloadend: (() => void) | null;
      readAsArrayBuffer(blob: Blob): void;
    };
  };
  if (globalScope.FileReader) {
    return;
  }
  class NodeFileReader {
    result: ArrayBuffer | null = null;
    onloadend: (() => void) | null = null;
    readAsArrayBuffer(blob: Blob): void {
      void blob.arrayBuffer().then((buffer) => {
        this.result = buffer;
        this.onloadend?.();
      });
    }
  }
  globalScope.FileReader = NodeFileReader;
}

async function main() {
  installFileReaderPolyfill();
  const scene = new THREE.Scene();
  const worker = buildWorker();
  scene.add(worker);
  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(scene, {
    binary: true,
    animations: [buildIdleClip()],
  });
  const data =
    result instanceof ArrayBuffer
      ? new Uint8Array(result)
      : (result as unknown as Uint8Array);
  await mkdir(dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, Buffer.from(data));
  console.log(`Wrote ${OUTPUT} (${data.byteLength} bytes)`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
