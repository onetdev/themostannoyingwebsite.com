/**
 * Verifies every Egg Tower GLB: parses, has non-empty bounds, sits on its
 * base, and keeps the node/material contract the runtime binds to.
 *
 * Run with: pnpm --filter @maw/web run verify:egg-tower-models
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLB_MODEL_NAMES } from '../../src/features/egg-tower/render/glb/model-names';
import { getModelRootName, getModelsDir, MODEL_NAMES } from './model-manifest';

interface ModelContract {
  /** Node names the runtime looks up (`getObjectByName`). */
  nodes?: readonly string[];
  /** Node-name prefixes that must exist. */
  nodePrefixes?: readonly string[];
  /** Node-name prefixes that must not exist (retired authored geometry). */
  forbiddenNodePrefixes?: readonly string[];
  /** Material names the runtime hides or relies on. */
  materials?: readonly string[];
}

const FIGURE_NODES = [
  'figure',
  'head',
  'leftArm',
  'rightArm',
  'leftLeg',
  'rightLeg',
] as const;

const EMPLOYEE_NODES = [...FIGURE_NODES, 'carry'] as const;

// Runtime reveals sheaves by wheat stock (`cornStack.length` = 10) and milk
// cans by milk stock (3 cans), so the authored counts are part of the
// contract.
const SILO_NODES = Array.from(
  { length: 10 },
  (_, index) => `wheatModel-${index}`,
);
// Runtime pulses every lit window (`datacenterGlassLit` material) and binds
// the top antenna sphere as the fully-built beacon (datacenter-l5 only).
const DATACENTER_MATERIALS = [
  'datacenterConcrete',
  'datacenterDark',
  'datacenterFrame',
  'datacenterGlass',
  'datacenterGlassLit',
] as const;
const DATACENTER_TOP_MATERIALS = [
  ...DATACENTER_MATERIALS,
  'datacenterRoof',
  'datacenterAntenna',
] as const;
// GLTFLoader sanitizes the Blender `.001`/`.002` suffixes to plain digits.
const DAIRY_NODES = ['cow', 'cow001', 'milkCan', 'milkCan001', 'milkCan002'];

const MODEL_CONTRACTS: Readonly<Record<string, ModelContract>> = {
  'coop-l1': {
    nodes: ['eggStack', 'coopSign', 'coopProgress'],
    nodePrefixes: ['chicken'],
    forbiddenNodePrefixes: ['meshWire'],
  },
  'coop-l2': {
    nodes: ['eggStack', 'coopSign', 'coopProgress'],
    nodePrefixes: ['chicken'],
    forbiddenNodePrefixes: ['meshWire'],
  },
  'coop-l3': {
    nodes: ['eggStack', 'coopSign', 'coopProgress'],
    nodePrefixes: ['chicken'],
    forbiddenNodePrefixes: ['meshWire'],
  },
  'barn-l1': {
    nodes: [
      'kitchenFire',
      'rawEggStack',
      'cookedEggStack',
      'chimneySmoke',
      'kitchenProgress',
      'kitchenZzz',
    ],
    materials: ['kitchenFire'],
  },
  'barn-l2': {
    nodes: [
      'kitchenFire',
      'rawEggStack',
      'cookedEggStack',
      'chimneySmoke',
      'kitchenProgress',
      'kitchenZzz',
    ],
    materials: ['kitchenFire'],
  },
  'barn-l3': {
    nodes: [
      'kitchenFire',
      'rawEggStack',
      'cookedEggStack',
      'chimneySmoke',
      'kitchenProgress',
      'kitchenZzz',
    ],
    materials: ['kitchenFire'],
  },
  'datacenter-l1': { materials: DATACENTER_MATERIALS },
  'datacenter-l2': { materials: DATACENTER_MATERIALS },
  'datacenter-l3': { materials: DATACENTER_MATERIALS },
  'datacenter-l4': { materials: DATACENTER_MATERIALS },
  'datacenter-l5': {
    nodes: ['datacenterAntenna-1'],
    materials: DATACENTER_TOP_MATERIALS,
  },
  'silo-l1': { nodes: SILO_NODES, materials: ['wheatModel'] },
  'silo-l2': { nodes: SILO_NODES, materials: ['wheatModel'] },
  'silo-l3': { nodes: SILO_NODES, materials: ['wheatModel'] },
  'dairy-l1': { nodes: DAIRY_NODES },
  'dairy-l2': { nodes: DAIRY_NODES },
  'dairy-l3': { nodes: DAIRY_NODES },
  bakery: {
    nodes: ['ovenGlow', 'chimneySmoke'],
    materials: ['kitchenFire'],
  },
  stand: { nodes: ['rawEggStack', 'cookedEggStack', 'standProgress'] },
  trash: { nodes: ['lid'] },
  weasel: { nodes: ['body', 'tail'] },
  worker: { nodes: EMPLOYEE_NODES },
  'employee-l1': { nodes: EMPLOYEE_NODES },
  'employee-l2': { nodes: EMPLOYEE_NODES },
  'employee-l3': { nodes: EMPLOYEE_NODES },
  'employee-l4': { nodes: EMPLOYEE_NODES },
  'employee-l5': { nodes: EMPLOYEE_NODES },
  'customer-l1': { nodes: FIGURE_NODES },
  'customer-l2': { nodes: FIGURE_NODES },
  'customer-l3': { nodes: FIGURE_NODES },
  'customer-l4': { nodes: FIGURE_NODES },
  cow: { nodes: ['cow'], materials: ['barnDark', 'egg'] },
  wheat: { materials: ['wheatModel'] },
  harvester: { nodes: ['carry'] },
};

function collectNodeNames(root: THREE.Object3D): string[] {
  const names: string[] = [];
  root.traverse((object) => {
    if (object.name) {
      names.push(object.name);
    }
  });
  return names;
}

function collectMaterialNames(root: THREE.Object3D): Set<string> {
  const names = new Set<string>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    for (const material of materials) {
      if (material?.name) {
        names.add(material.name);
      }
    }
  });
  return names;
}

function checkNodes(
  file: string,
  contract: ModelContract,
  nodeNames: readonly string[],
  issues: string[],
): void {
  const nodeSet = new Set(nodeNames);
  for (const node of contract.nodes ?? []) {
    if (!nodeSet.has(node)) {
      issues.push(`${file}: missing node "${node}"`);
    }
  }
  for (const prefix of contract.nodePrefixes ?? []) {
    if (!nodeNames.some((name) => name.startsWith(prefix))) {
      issues.push(`${file}: missing node prefix "${prefix}"`);
    }
  }
  for (const prefix of contract.forbiddenNodePrefixes ?? []) {
    if (nodeNames.some((name) => name.startsWith(prefix))) {
      issues.push(`${file}: contains retired node prefix "${prefix}"`);
    }
  }
}

function checkContract(
  file: string,
  modelName: string,
  root: THREE.Object3D,
  issues: string[],
): void {
  const contract = MODEL_CONTRACTS[modelName];
  if (!contract) {
    return;
  }
  checkNodes(file, contract, collectNodeNames(root), issues);
  const materialSet = collectMaterialNames(root);
  for (const material of contract.materials ?? []) {
    if (!materialSet.has(material)) {
      issues.push(`${file}: missing material "${material}"`);
    }
  }
}

async function parseGlb(
  loader: GLTFLoader,
  path: string,
): Promise<THREE.Group> {
  const buffer = await readFile(path);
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
  return gltf.scene;
}

function checkFilesOnDisk(
  diskFiles: readonly string[],
  expectedFiles: ReadonlySet<string>,
): string[] {
  const issues: string[] = [];
  for (const file of diskFiles) {
    if (!expectedFiles.has(file)) {
      issues.push(`unexpected GLB file: ${file}`);
    }
  }
  for (const file of expectedFiles) {
    if (!diskFiles.includes(file)) {
      issues.push(`missing GLB file: ${file}`);
    }
  }
  return issues;
}

function checkSceneGeometry(
  file: string,
  modelName: string,
  scene: THREE.Group,
): { issues: string[]; size: THREE.Vector3 } {
  const issues: string[] = [];
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  if (!(size.x > 0.01 && size.y > 0.01 && size.z > 0.01)) {
    issues.push(`${file}: empty bounds`);
  }
  // Some buildings float slightly above the ground (barn floor is at 0.1).
  if (Math.abs(box.min.y) > 0.15) {
    issues.push(
      `${file}: base is not on the ground (min y=${box.min.y.toFixed(3)})`,
    );
  }
  if (Math.hypot(center.x, center.z) > 0.05) {
    issues.push(
      `${file}: footprint not centered on origin (center=${center.x.toFixed(3)},${center.z.toFixed(3)})`,
    );
  }
  // three's GLTFLoader adds an unnamed scene wrapper around the GLB root.
  const attachments = scene.children.filter((child) => child.parent === scene);
  const rootName = attachments[0]?.name;
  const expectedRoot = getModelRootName(modelName);
  if (rootName !== expectedRoot) {
    issues.push(
      `${file}: root node "${rootName ?? ''}" != expected "${expectedRoot}"`,
    );
  }
  return { issues, size };
}

function checkRuntimePreloadList(): string[] {
  const runtime = new Set<string>(GLB_MODEL_NAMES);
  const expected = new Set(MODEL_NAMES.map((name) => `${name}.glb`));
  const issues: string[] = [];
  for (const name of expected) {
    if (!runtime.has(name)) {
      issues.push(`runtime GLB preload list missing: ${name}`);
    }
  }
  for (const name of runtime) {
    if (!expected.has(name)) {
      issues.push(`runtime GLB preload list has unexpected model: ${name}`);
    }
  }
  return issues;
}

async function main(): Promise<void> {
  const dir = getModelsDir();
  const expectedFiles = new Set(MODEL_NAMES.map((name) => `${name}.glb`));
  const diskFiles = (await readdir(dir))
    .filter((name) => name.endsWith('.glb'))
    .sort();
  const issues = [
    ...checkFilesOnDisk(diskFiles, expectedFiles),
    ...checkRuntimePreloadList(),
  ];

  const loader = new GLTFLoader();
  for (const modelName of MODEL_NAMES) {
    const file = `${modelName}.glb`;
    if (!diskFiles.includes(file)) {
      continue;
    }
    const scene = await parseGlb(loader, join(dir, file));
    const checked = checkSceneGeometry(file, modelName, scene);
    issues.push(...checked.issues);
    checkContract(file, modelName, scene, issues);
    console.log(
      `${file.padEnd(18)} ${checked.size.x.toFixed(2)} x ${checked.size.y.toFixed(2)} x ${checked.size.z.toFixed(2)}`,
    );
  }

  if (issues.length > 0) {
    console.error(`\n${issues.length} model contract issue(s):`);
    for (const issue of issues) {
      console.error(`  - ${issue}`);
    }
    process.exitCode = 1;
    return;
  }
  console.log(
    `Verified ${MODEL_NAMES.length}/${MODEL_NAMES.length} GLBs (bounds, pivots, nodes, materials)`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
