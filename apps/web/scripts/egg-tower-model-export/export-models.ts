import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { installDomShim } from './dom-shim';

installDomShim();

const { buildShowcaseRawCells, SHOWCASE_ROWS } = await import(
  '../../src/features/egg-tower/render/showcase-models'
);
const { createFarmWorld } = await import(
  '../../src/features/egg-tower/render/world'
);
const { convertToStandardMaterials, nameMeshesByMaterial, stripHelperObjects } =
  await import('./dom-shim');

/**
 * Exports every Egg Tower showcase model variant to a standalone GLB under
 * `public/assets/egg-tower/models/`. Model files are named
 * `<row>[-l<level>].glb`, e.g. `coop-l1.glb`..`coop-l3.glb`, `worker.glb`,
 * `employee-l1.glb`..`employee-l5.glb`.
 *
 * Files follow the pipeline convention in `render/gltf.ts`: 1 unit = 1 world
 * unit at the game's native scale, +Z forward, origin at the feet/base with
 * the model's X/Z footprint centered on the origin. Runtime-only helpers
 * (labels, progress bars, smoke puffs, carried goods, the worker's scythe and
 * corn) are stripped so the GLBs contain just the editable model geometry.
 *
 * Run with: pnpm --filter @maw/web exec tsx scripts/egg-tower-model-export/export-models.ts
 */

const OUTPUT_DIR = resolve(process.cwd(), 'public/assets/egg-tower/models');

// See scripts/build-egg-tower-models.ts: GLTFExporter's binary path expects a
// browser FileReader/Blob, so provide the tiny slice Node needs.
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

function modelFileName(rowId: string, level: number, levels: number): string {
  if (rowId === 'worker') {
    return 'worker.glb';
  }
  if (levels === 1) {
    return `${rowId}.glb`;
  }
  return `${rowId}-l${level}.glb`;
}

async function exportModel(scene: THREE.Scene): Promise<Uint8Array> {
  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(scene, { binary: true });
  return result instanceof ArrayBuffer
    ? new Uint8Array(result)
    : (result as unknown as Uint8Array);
}

interface ExportStats {
  files: number;
  bytes: number;
}

/** Drops anything the builder flagged hidden (inactive tiers, excess hens). */
function pruneHidden(root: THREE.Object3D): void {
  const hidden: THREE.Object3D[] = [];
  for (const child of root.children) {
    if (!child.visible) {
      hidden.push(child);
      continue;
    }
    pruneHidden(child);
  }
  for (const object of hidden) {
    object.removeFromParent();
  }
}

/** Centers the footprint on X/Z and rests the base on Y=0 at native scale. */
function recenterOnBase(model: THREE.Group): void {
  model.scale.setScalar(1);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  if (box.isEmpty()) {
    return;
  }
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -box.min.y, -center.z);
  model.updateMatrixWorld(true);
}

/** Removes the worker's dynamic scythe and carried corn cobs. */
function pruneWorkerExtras(model: THREE.Group): void {
  const extras: THREE.Object3D[] = [];
  for (const child of model.children) {
    // Carried egg container sits at y ≈ 1.96 and holds the scythe, corn
    // stack and hidden egg slots. The head group is at y = 1.52, so use a
    // threshold clearly above it.
    if (child.type === 'Group' && child.position.y > 1.9) {
      extras.push(child);
    }
  }
  for (const extra of extras) {
    extra.removeFromParent();
  }
}

async function exportRow(
  row: (typeof SHOWCASE_ROWS)[number],
  stats: ExportStats,
): Promise<void> {
  const world = createFarmWorld(null);
  const cells = buildShowcaseRawCells(world, row).map(({ model, level }) => {
    pruneHidden(model);
    if (row.id === 'worker') {
      pruneWorkerExtras(model);
    }
    recenterOnBase(model);
    return { model, level };
  });

  for (const { model, level } of cells) {
    const scene = new THREE.Scene();
    scene.name = `${row.id}-l${level}`;
    const root = new THREE.Group();
    root.name = row.id;
    root.add(model);
    scene.add(root);
    stripHelperObjects(root);
    convertToStandardMaterials(root);
    nameMeshesByMaterial(root);
    const data = await exportModel(scene);
    const fileName = modelFileName(row.id, level, row.levels);
    const outputPath = resolve(OUTPUT_DIR, fileName);
    await mkdir(OUTPUT_DIR, { recursive: true });
    await writeFile(outputPath, Buffer.from(data));
    stats.files += 1;
    stats.bytes += data.byteLength;
    console.log(`Wrote ${fileName} (${data.byteLength} bytes)`);
  }
}

async function main() {
  installFileReaderPolyfill();
  const stats: ExportStats = { files: 0, bytes: 0 };
  for (const row of SHOWCASE_ROWS) {
    await exportRow(row, stats);
  }
  console.log(
    `Exported ${stats.files} GLB files (${(stats.bytes / 1024).toFixed(1)} KiB) to ${OUTPUT_DIR}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
