import * as THREE from 'three';
import { createToonGradientMap } from '../core/materials';
import type { FarmWorld } from '../core/world';

/**
 * Low-poly corn plant and corn cob builders shared by the harvestable
 * cornfield, the surrounding background field, the worker's carried stack,
 * the silo stack and the model showcase. Everything is merged into a couple
 * of vertex-colored toon geometries so a field of stalks stays cheap to render.
 */

const STALK_COLOR = '#7f9b3f';
const STALK_BASE = '#6b8734';
const LEAF_LIGHT = '#93c153';
const LEAF_MID = '#6fa63f';
const LEAF_DARK = '#4f8230';
const TASSEL_COLOR = '#e0c56a';
const TASSEL_DARK = '#cdb04e';
const COB_YELLOW = '#f3c53d';
const COB_GOLD = '#e0aa2e';
const _COB_LIGHT = '#f9d968';
const HUSK_COLOR = '#8fae48';
const HUSK_PALE = '#b8c96a';

const toonGradientMap = createToonGradientMap();

export interface CornModelAssets {
  plantGeometry: THREE.BufferGeometry;
  plantMaterial: THREE.MeshToonMaterial;
  cobGeometry: THREE.BufferGeometry;
  cobMaterial: THREE.MeshToonMaterial;
}

interface LeafOptions {
  length: number;
  width: number;
  arch: number;
  droop: number;
  segments?: number;
}

interface Transform {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}

interface PartOptions {
  source: THREE.BufferGeometry;
  color: string;
  matrix: THREE.Matrix4;
  /** Optional second color blended toward the +X tip (+Y tip for cobs). */
  tipColor?: string;
}

function colorGeometry(
  geometry: THREE.BufferGeometry,
  color: string,
  tipColor?: string,
): void {
  const base = new THREE.Color(color);
  const tip = tipColor ? new THREE.Color(tipColor) : base;
  const positions = geometry.getAttribute('position');
  const count = positions.count;
  const colors = new Float32Array(count * 3);
  if (!tipColor) {
    for (let index = 0; index < count; index += 1) {
      colors[index * 3] = base.r;
      colors[index * 3 + 1] = base.g;
      colors[index * 3 + 2] = base.b;
    }
  } else {
    let maxX = 0;
    for (let index = 0; index < count; index += 1) {
      maxX = Math.max(maxX, Math.abs(positions.getX(index)));
    }
    maxX ||= 1;
    for (let index = 0; index < count; index += 1) {
      const blend = Math.min(1, Math.abs(positions.getX(index)) / maxX);
      colors[index * 3] = base.r + (tip.r - base.r) * blend;
      colors[index * 3 + 1] = base.g + (tip.g - base.g) * blend;
      colors[index * 3 + 2] = base.b + (tip.b - base.b) * blend;
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function compose({
  position,
  rotation,
  scale = [1, 1, 1],
}: Transform): THREE.Matrix4 {
  const quaternion = new THREE.Quaternion();
  if (rotation) {
    quaternion.setFromEuler(new THREE.Euler(...rotation));
  }
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    quaternion,
    new THREE.Vector3(...scale),
  );
}

interface Part {
  geometry: THREE.BufferGeometry;
}

function addPart(parts: Part[], options: PartOptions): void {
  const copy = options.source.clone();
  copy.applyMatrix4(options.matrix);
  colorGeometry(copy, options.color, options.tipColor);
  parts.push({ geometry: copy });
}

function withTransform(parent: THREE.Matrix4, local: Transform): THREE.Matrix4 {
  return parent.clone().multiply(compose(local));
}

interface MergeBuffers {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
}

function appendVertex(
  source: THREE.BufferGeometry,
  buffers: MergeBuffers,
  vertexIndex: number,
): void {
  const position = source.getAttribute('position');
  buffers.positions.push(
    position.getX(vertexIndex),
    position.getY(vertexIndex),
    position.getZ(vertexIndex),
  );
  const normal = source.getAttribute('normal');
  if (normal) {
    buffers.normals.push(
      normal.getX(vertexIndex),
      normal.getY(vertexIndex),
      normal.getZ(vertexIndex),
    );
  }
  const uv = source.getAttribute('uv');
  if (uv) {
    buffers.uvs.push(uv.getX(vertexIndex), uv.getY(vertexIndex));
  }
  const color = source.getAttribute('color');
  if (color) {
    buffers.colors.push(
      color.getX(vertexIndex),
      color.getY(vertexIndex),
      color.getZ(vertexIndex),
    );
  }
}

function appendPartGeometry(
  source: THREE.BufferGeometry,
  buffers: MergeBuffers,
): void {
  if (!source.getAttribute('position')) {
    source.dispose();
    return;
  }
  const index = source.getIndex();
  const vertexCount = index
    ? index.count
    : source.getAttribute('position').count;
  for (let step = 0; step < vertexCount; step += 1) {
    appendVertex(source, buffers, index ? index.getX(step) : step);
  }
  source.dispose();
}

/**
 * Minimal geometry merge for non-indexed parts. Every part carries position,
 * normal, uv and color attributes; indices are expanded so mixed indexed and
 * non-indexed sources concatenate cleanly without a three.js addon import
 * (addons are ESM-only and trip up Jest's CommonJS transform).
 */
function mergeParts(parts: Part[]): THREE.BufferGeometry | null {
  if (parts.length === 0) {
    return null;
  }
  const buffers: MergeBuffers = {
    positions: [],
    normals: [],
    uvs: [],
    colors: [],
  };
  for (const part of parts) {
    appendPartGeometry(part.geometry, buffers);
  }
  const { positions, normals, uvs, colors } = buffers;
  if (positions.length === 0) {
    return null;
  }
  const vertexCount = positions.length / 3;
  const merged = new THREE.BufferGeometry();
  merged.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  if (normals.length === positions.length) {
    merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  }
  if (uvs.length === vertexCount * 2) {
    merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  }
  if (colors.length === positions.length) {
    merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  if (!merged.getAttribute('normal')) {
    merged.computeVertexNormals();
  }
  return merged;
}

/**
 * A curved corn leaf blade extending along +X from the origin. The ribbon
 * arches up then droops toward the tip with a raised center ridge so toon
 * shading gets two crisp facets across each blade.
 */
function createLeafGeometry({
  length,
  width,
  arch,
  droop,
  segments = 5,
}: LeafOptions): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let step = 0; step <= segments; step += 1) {
    const t = step / segments;
    const x = length * t;
    const y = arch * Math.sin(Math.PI * t * 0.88) - droop * t * t;
    const taper = 0.22 * (1 - t) + 0.78 * Math.sin(Math.PI * t ** 0.68);
    const halfWidth = Math.max(0.001, width * taper * 0.5);
    const ridge = halfWidth * 0.3;
    positions.push(x, y, -halfWidth);
    positions.push(x, y + ridge, 0);
    positions.push(x, y, halfWidth);
    uvs.push(t, 0, t, 0.5, t, 1);
  }
  for (let step = 0; step < segments; step += 1) {
    const a = step * 3;
    const b = (step + 1) * 3;
    indices.push(
      a,
      b,
      b + 1,
      a,
      b + 1,
      a + 1,
      a + 1,
      b + 1,
      b + 2,
      a + 1,
      b + 2,
      a + 2,
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Appends cob parts (pointing along +Y, centered on the origin) transformed by
 * `transform`: a golden capsule with raised kernel ridges, a pale husk cuff at
 * the base and a silk tuft at the tip.
 */
function addCobParts(parts: Part[], transform: THREE.Matrix4): void {
  const cob = new THREE.CapsuleGeometry(0.1, 0.22, 4, 8);
  addPart(parts, {
    source: cob,
    color: COB_YELLOW,
    matrix: withTransform(transform, { position: [0, 0, 0] }),
  });

  // Kernel rows as slightly raised rings around the cob.
  const ring = new THREE.TorusGeometry(0.098, 0.015, 3, 8);
  for (const [y, scale] of [
    [-0.1, 0.82],
    [-0.04, 0.98],
    [0.02, 1],
    [0.08, 0.92],
    [0.12, 0.74],
  ] as const) {
    addPart(parts, {
      source: ring,
      color: COB_GOLD,
      matrix: withTransform(transform, {
        position: [0, y, 0],
        rotation: [Math.PI / 2, 0, 0],
        scale: [scale, scale, scale],
      }),
    });
  }

  // Husk cuff wrapping the base, with two leaves peeling outward.
  const husk = new THREE.ConeGeometry(0.135, 0.18, 6, 1, true);
  addPart(parts, {
    source: husk,
    color: HUSK_COLOR,
    matrix: withTransform(transform, {
      position: [0, -0.16, 0],
      rotation: [Math.PI, 0, 0],
    }),
  });
  for (const side of [-1, 1]) {
    addPart(parts, {
      source: husk,
      color: side < 0 ? HUSK_PALE : HUSK_COLOR,
      matrix: withTransform(transform, {
        position: [side * 0.09, -0.15, side * 0.03],
        rotation: [0.35 * side, side * 0.5, side * 0.75],
        scale: [0.46, 0.8, 0.5],
      }),
    });
  }

  // Fine silk strands poking out of the tip.
  const silk = new THREE.ConeGeometry(0.022, 0.12, 4);
  for (const [x, z, tiltX, tiltZ] of [
    [0.015, 0, 0.25, 0.1],
    [-0.02, 0.012, -0.15, -0.22],
    [0, -0.02, 0.08, 0.2],
  ] as const) {
    addPart(parts, {
      source: silk,
      color: TASSEL_COLOR,
      matrix: withTransform(transform, {
        position: [x, 0.24, z],
        rotation: [tiltX, 0, tiltZ],
      }),
    });
  }
  cob.dispose();
  ring.dispose();
  husk.dispose();
  silk.dispose();
}

/**
 * Corn cob centered on the origin, pointing along +Y: about 0.38 units long
 * and 0.21 units wide.
 */
export function createCornCobGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [];
  addCobParts(parts, compose({ position: [0, 0, 0] }));
  const merged = mergeParts(parts);
  if (!merged) {
    throw new Error('failed to build corn cob geometry');
  }
  return merged;
}

function addStalk(parts: Part[]): void {
  const lower = new THREE.CylinderGeometry(0.036, 0.058, 0.62, 6, 1);
  addPart(parts, {
    source: lower,
    color: STALK_BASE,
    tipColor: STALK_COLOR,
    matrix: compose({ position: [0, 0.31, 0] }),
  });
  const middle = new THREE.CylinderGeometry(0.028, 0.036, 0.52, 6, 1);
  addPart(parts, {
    source: middle,
    color: STALK_COLOR,
    matrix: compose({ position: [0, 0.88, 0] }),
  });
  const upper = new THREE.CylinderGeometry(0.018, 0.028, 0.36, 6, 1);
  addPart(parts, {
    source: upper,
    color: STALK_COLOR,
    matrix: compose({ position: [0, 1.32, 0] }),
  });
  lower.dispose();
  middle.dispose();
  upper.dispose();
}

function addLeaves(parts: Part[]): void {
  // Alternating spiral of arching blades, lower leaves long and broad.
  const count = 10;
  const goldenAngle = 2.39996;
  for (let index = 0; index < count; index += 1) {
    const t = index / (count - 1);
    const angle = index * goldenAngle + 0.35;
    const height = 0.16 + t * 1.2;
    const leaf = createLeafGeometry({
      length: 0.7 - t * 0.34,
      width: 0.13 - t * 0.045,
      arch: 0.14 + (1 - t) * 0.09,
      droop: 0.2 + (1 - t) * 0.1,
    });
    const color =
      index % 3 === 0 ? LEAF_LIGHT : index % 3 === 1 ? LEAF_MID : LEAF_DARK;
    addPart(parts, {
      source: leaf,
      color,
      tipColor: LEAF_LIGHT,
      matrix: compose({ position: [0, height, 0], rotation: [0, angle, 0] }),
    });
    leaf.dispose();
  }
}

function addTassel(parts: Part[]): void {
  const spike = new THREE.ConeGeometry(0.016, 0.22, 4);
  addPart(parts, {
    source: spike,
    color: TASSEL_COLOR,
    matrix: compose({ position: [0, 1.62, 0] }),
  });
  for (let index = 0; index < 5; index += 1) {
    const angle = index * 1.2566;
    const tilt = 0.35 + (index % 2) * 0.12;
    addPart(parts, {
      source: spike,
      color: index % 2 === 0 ? TASSEL_COLOR : TASSEL_DARK,
      matrix: compose({
        position: [Math.sin(angle) * 0.07, 1.55, Math.cos(angle) * 0.07],
        rotation: [Math.sin(angle) * tilt, 0, -Math.cos(angle) * tilt],
        scale: [0.8, 0.9, 0.8],
      }),
    });
  }
  spike.dispose();
}

function addCob(parts: Part[]): void {
  const angle = -0.6;
  addCobParts(
    parts,
    compose({
      position: [Math.sin(angle) * 0.11, 0.8, Math.cos(angle) * 0.11],
      rotation: [0.3, angle, 0.1],
      scale: [0.82, 0.82, 0.82],
    }),
  );

  // Two husk leaves cradling the cob where it meets the stalk.
  for (const side of [-1, 1]) {
    const husk = createLeafGeometry({
      length: 0.32,
      width: 0.13,
      arch: 0.08,
      droop: 0.18,
      segments: 4,
    });
    addPart(parts, {
      source: husk,
      color: side < 0 ? HUSK_PALE : HUSK_COLOR,
      tipColor: HUSK_PALE,
      matrix: compose({
        position: [Math.sin(angle) * 0.04, 0.7, Math.cos(angle) * 0.04],
        rotation: [0.35 * side, angle + side * 0.55, side * 0.25],
      }),
    });
    husk.dispose();
  }
}

/**
 * Unit corn plant: a tapered stalk ~1.6 units tall with ten arching blade
 * leaves, a golden tassel at the top and a husked cob hugging the stalk around
 * y=0.8.
 */
export function createCornPlantGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [];
  addStalk(parts);
  addLeaves(parts);
  addTassel(parts);
  addCob(parts);
  const merged = mergeParts(parts);
  if (!merged) {
    throw new Error('failed to build corn plant geometry');
  }
  return merged;
}

function createToonMaterial(): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color: '#ffffff',
    name: 'cornModel',
    vertexColors: true,
    gradientMap: toonGradientMap,
    side: THREE.DoubleSide,
  });
}

const CORN_ASSETS_KEY = Symbol('corn-model-assets');

type WorldWithCorn = FarmWorld & { [CORN_ASSETS_KEY]?: CornModelAssets };

export function getCornModelAssets(world: FarmWorld): CornModelAssets {
  const store = world as WorldWithCorn;
  if (!store[CORN_ASSETS_KEY]) {
    store[CORN_ASSETS_KEY] = {
      plantGeometry: createCornPlantGeometry(),
      plantMaterial: createToonMaterial(),
      cobGeometry: createCornCobGeometry(),
      cobMaterial: createToonMaterial(),
    };
  }
  return store[CORN_ASSETS_KEY] as CornModelAssets;
}

/** A single standing plant mesh (used in the showcase). */
export function createCornPlantMesh(world: FarmWorld): THREE.Mesh {
  const assets = getCornModelAssets(world);
  const mesh = new THREE.Mesh(assets.plantGeometry, assets.plantMaterial);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A single carried/silo cob mesh. */
export function createCornCobMesh(world: FarmWorld): THREE.Mesh {
  const assets = getCornModelAssets(world);
  const mesh = new THREE.Mesh(assets.cobGeometry, assets.cobMaterial);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
