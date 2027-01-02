import * as THREE from 'three';
import {
  generateIslandLayout,
  type IslandLayout,
  PERIMETER_FENCE_RUNS,
  tileRectToWorld,
} from '#/game';

/**
 * Baked ground-contact ambient occlusion for the merged island terrain.
 *
 * The terrain is built once from the surface matrix, so its AO is computed
 * from occluders that are always present regardless of purchase state:
 * perimeter fence runs and apron trees/shrubs. Each vertex's shade is
 * multiplied into the geometry's `color` attribute, which the vertex-color
 * toon terrain material multiplies into the atlas diffuse.
 *
 * Purchase-gated structures (buildings and the chicken/cattle yard fences)
 * are intentionally not occluders here: they appear and disappear with the
 * save while the terrain geometry never changes. Their contact AO is baked
 * into their own GLBs (or comes from the procedural box height ramp) so an
 * unbuilt plot does not show phantom fence shadow.
 */

interface Occluder {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  radius: number;
  strength: number;
}

const FENCE_RADIUS = 0.85;
const FENCE_STRENGTH = 0.28;
const TREE_RADIUS = 1.15;
const TREE_STRENGTH = 0.34;
const SHRUB_RADIUS = 0.55;
const SHRUB_STRENGTH = 0.16;
/** Tree/shrub positions match `addApronVegetation` (tile centre). */
const PLANT_OFFSET = 0.5;

function smoothstep(edge0: number, edge1: number, value: number): number {
  if (edge1 <= edge0) {
    return value >= edge1 ? 1 : 0;
  }
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Shade for a point from one axis-aligned occluder footprint. */
function shadeFromBox(x: number, z: number, box: Occluder): number {
  const dx = Math.max(box.minX - x, 0, x - box.maxX);
  const dz = Math.max(box.minZ - z, 0, z - box.maxZ);
  const distance = Math.hypot(dx, dz);
  if (distance >= box.radius) {
    return 1;
  }
  const falloff = 1 - smoothstep(0, box.radius, distance);
  return 1 - box.strength * falloff;
}

function rectOccluder(
  rect: { tx: number; tz: number; tw: number; td: number },
  radius: number,
  strength: number,
): Occluder {
  const bounds = tileRectToWorld(rect);
  return { ...bounds, radius, strength };
}

function buildOccluders(layout: IslandLayout): Occluder[] {
  const occluders: Occluder[] = [];
  for (const run of PERIMETER_FENCE_RUNS) {
    occluders.push(rectOccluder(run, FENCE_RADIUS, FENCE_STRENGTH));
  }
  for (const plant of layout.plants) {
    const x = plant.tx + PLANT_OFFSET;
    const z = plant.tz + PLANT_OFFSET;
    const isTree = plant.kind === 'tree';
    const radius = isTree ? TREE_RADIUS : SHRUB_RADIUS;
    const strength = isTree ? TREE_STRENGTH : SHRUB_STRENGTH;
    occluders.push({
      minX: x,
      maxX: x,
      minZ: z,
      maxZ: z,
      radius,
      strength,
    });
  }
  return occluders;
}

/**
 * Writes a baked AO shade into the terrain geometry's RGB `color` attribute.
 * Only the flat top faces (world y === 0) are darkened; the diorama side
 * walls keep full brightness so the slab reads as its own material.
 */
export function applyTerrainVertexAO(
  geometry: THREE.BufferGeometry,
  layout: IslandLayout = generateIslandLayout(),
): void {
  const position = geometry.getAttribute('position');
  const count = position.count;
  const colors = new Float32Array(count * 3);
  const occluders = buildOccluders(layout);
  for (let index = 0; index < count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    let shade = 1;
    if (y === 0) {
      for (const box of occluders) {
        shade *= shadeFromBox(x, z, box);
      }
    }
    colors[index * 3] = shade;
    colors[index * 3 + 1] = shade;
    colors[index * 3 + 2] = shade;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
