import * as THREE from 'three';

/**
 * Per-vertex ambient-occlusion helpers for procedural geometry.
 *
 * Authored GLBs get their AO baked in Blender (`scripts/egg-tower-model-export/
 * blender/vertex_ao.py`) and exported as `COLOR_0`. Procedural meshes are
 * built at runtime from shared unit geometries, so their AO is a cheap
 * analytic height ramp baked into the same `color` attribute the toon
 * materials multiply into the diffuse color.
 */

export interface HeightAOOptions {
  /** Darkest multiplier at the bottom of the ramp (0..1). */
  floor?: number;
  /** Lowest local Y that receives AO; defaults to the geometry minimum. */
  from?: number;
  /** Local Y where the ramp reaches full brightness; defaults to the midpoint. */
  to?: number;
}

const DEFAULT_FLOOR = 0.62;

function smoothstep(edge0: number, edge1: number, value: number): number {
  if (edge1 <= edge0) {
    return value >= edge1 ? 1 : 0;
  }
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Guarantees the geometry has a white RGB `color` attribute so a
 * `vertexColors` material renders it unchanged (three leaves a missing
 * attribute unbound instead of defaulting to white).
 */
export function ensureVertexColor(
  geometry: THREE.BufferGeometry,
): THREE.BufferAttribute {
  return ensureColorAttribute(geometry);
}

function ensureColorAttribute(
  geometry: THREE.BufferGeometry,
): THREE.BufferAttribute {
  const existing = geometry.getAttribute('color');
  if (existing && existing.itemSize === 3) {
    return existing as THREE.BufferAttribute;
  }
  const count = geometry.getAttribute('position').count;
  const color = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  for (let index = 0; index < count; index += 1) {
    color.setXYZ(index, 1, 1, 1);
  }
  geometry.setAttribute('color', color);
  return color;
}

/**
 * Multiplies a vertical AO ramp into the geometry's `color` attribute. Bottom
 * vertices darken to `floor` and fade to full brightness at `to`, which reads
 * as soft ground-contact / underside occlusion on the shared unit primitives
 * (boxes, spheres, cylinders, gables) used by procedural props and actors.
 */
export function applyHeightVertexAO(
  geometry: THREE.BufferGeometry,
  options: HeightAOOptions = {},
): void {
  const position = geometry.getAttribute('position');
  if (!position) {
    return;
  }
  const floor = options.floor ?? DEFAULT_FLOOR;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < position.count; index += 1) {
    const y = position.getY(index);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const from = options.from ?? minY;
  const to = options.to ?? minY + (maxY - minY) * 0.5;
  const color = ensureColorAttribute(geometry);
  for (let index = 0; index < position.count; index += 1) {
    const y = position.getY(index);
    const shade = floor + (1 - floor) * smoothstep(from, to, y);
    color.setXYZ(
      index,
      color.getX(index) * shade,
      color.getY(index) * shade,
      color.getZ(index) * shade,
    );
  }
  color.needsUpdate = true;
}

/**
 * Multiplies a per-vertex shade (0..1) into the geometry's `color` attribute.
 * Existing authored vertex colors are preserved; vertices without a color
 * attribute start at white.
 */
export function multiplyVertexShade(
  geometry: THREE.BufferGeometry,
  shadeAt: (vertexIndex: number, position: THREE.Vector3) => number,
): void {
  const position = geometry.getAttribute('position');
  if (!position) {
    return;
  }
  const color = ensureColorAttribute(geometry);
  const point = new THREE.Vector3();
  for (let index = 0; index < position.count; index += 1) {
    point.fromBufferAttribute(position, index);
    const shade = shadeAt(index, point);
    color.setXYZ(
      index,
      color.getX(index) * shade,
      color.getY(index) * shade,
      color.getZ(index) * shade,
    );
  }
  color.needsUpdate = true;
}
