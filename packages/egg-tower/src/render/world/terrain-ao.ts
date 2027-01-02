import * as THREE from 'three';
import {
  BAKERY_COLLIDER,
  BARN_COLLIDER,
  CATTLE_YARD_FENCE_RUNS,
  CHICKEN_YARD_FENCE_RUNS,
  COOP_HOUSE_WORLD_RECT,
  type ColliderBox,
  DATA_CENTER_COLLIDER,
  generateIslandLayout,
  type IslandLayout,
  PAD_TILES,
  PERIMETER_FENCE_RUNS,
  type PurchaseLevels,
  SILO_COLLIDER,
  STAND_COLLIDER,
  TILE_PLACEMENTS,
  TRASH_COLLIDER,
  tileRectToWorld,
} from '#/game';

/**
 * Ground-contact ambient occlusion for the merged island terrain.
 *
 * The terrain geometry never changes, but the structures that occlude its
 * ground do: the perimeter fence and apron plants are always present, while
 * buildings, storage crates and the chicken/cattle yard fences appear with
 * purchase state. `applyTerrainVertexAO` bakes both sets into the geometry's
 * `color` attribute (the vertex-color toon terrain material multiplies it
 * into the atlas diffuse), and `getTerrainAOKey` tells the scene when the
 * purchase-driven occluders changed so it can re-bake without recomputing
 * every frame.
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
const BUILDING_RADIUS = 1.15;
const BUILDING_STRENGTH = 0.34;
const PROP_RADIUS = 0.7;
const PROP_STRENGTH = 0.24;
const HEDGE_RADIUS = 0.65;
const HEDGE_STRENGTH = 0.2;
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

function boxOccluder(
  box: ColliderBox,
  radius: number,
  strength: number,
): Occluder {
  return {
    minX: box.minX,
    maxX: box.maxX,
    minZ: box.minZ,
    maxZ: box.maxZ,
    radius,
    strength,
  };
}

function padOccluder(id: string): Occluder | null {
  const tile = PAD_TILES[id];
  if (!tile) {
    return null;
  }
  return rectOccluder(
    { tx: tile.tx, tz: tile.tz, tw: 1, td: 1 },
    PROP_RADIUS,
    PROP_STRENGTH,
  );
}

/** Occluders that exist regardless of purchase state. */
function buildStaticOccluders(layout: IslandLayout): Occluder[] {
  const occluders: Occluder[] = [];
  for (const run of PERIMETER_FENCE_RUNS) {
    occluders.push(rectOccluder(run, FENCE_RADIUS, FENCE_STRENGTH));
  }
  // The market stand and hedge strip are built with the map, not purchased.
  occluders.push(
    boxOccluder(STAND_COLLIDER, BUILDING_RADIUS, BUILDING_STRENGTH),
  );
  occluders.push(
    rectOccluder(TILE_PLACEMENTS.bushes, HEDGE_RADIUS, HEDGE_STRENGTH),
  );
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

/** Occluders added/removed by the current purchase levels. */
function buildPurchaseOccluders(purchases: PurchaseLevels): Occluder[] {
  const occluders: Occluder[] = [];
  const building = (box: ColliderBox, built: boolean): void => {
    if (built) {
      occluders.push(boxOccluder(box, BUILDING_RADIUS, BUILDING_STRENGTH));
    }
  };
  const prop = (id: string, built: boolean): void => {
    if (!built) {
      return;
    }
    const occluder = padOccluder(id);
    if (occluder) {
      occluders.push(occluder);
    }
  };

  building(BARN_COLLIDER, purchases.barn >= 1);
  building(SILO_COLLIDER, purchases.silo >= 1);
  building(TRASH_COLLIDER, purchases.trash >= 1);
  building(BAKERY_COLLIDER, purchases.bakery >= 1);
  building(DATA_CENTER_COLLIDER, purchases['data-center'] >= 1);

  if (purchases['chicken-area'] >= 1) {
    for (const run of CHICKEN_YARD_FENCE_RUNS) {
      occluders.push(rectOccluder(run, FENCE_RADIUS, FENCE_STRENGTH));
    }
    occluders.push(
      boxOccluder(COOP_HOUSE_WORLD_RECT, BUILDING_RADIUS, BUILDING_STRENGTH),
    );
  }
  if (purchases['cattle-area'] >= 1) {
    for (const run of CATTLE_YARD_FENCE_RUNS) {
      occluders.push(rectOccluder(run, FENCE_RADIUS, FENCE_STRENGTH));
    }
  }

  if (purchases['cold-cellar'] >= 1) {
    occluders.push(
      rectOccluder(TILE_PLACEMENTS.coldCellar, PROP_RADIUS, PROP_STRENGTH),
    );
  }
  if (purchases.pier >= 1) {
    occluders.push(
      rectOccluder(TILE_PLACEMENTS.pier, PROP_RADIUS, PROP_STRENGTH),
    );
  }
  prop('well-irrigation', purchases.well >= 1);
  prop('dog-house', purchases['dog-house'] >= 1);
  prop('egg-storage-1', purchases['egg-storage'] >= 1);
  prop('egg-storage-2', purchases['egg-storage'] >= 2);
  prop('bread-storage-1', purchases['bread-storage'] >= 1);
  prop('bread-storage-2', purchases['bread-storage'] >= 2);
  prop('milk-storage-1', purchases['milk-storage'] >= 1);
  prop('milk-storage-2', purchases['milk-storage'] >= 2);
  return occluders;
}

/** Purchase levels that change the terrain AO occluder set. */
const TERRAIN_AO_PURCHASE_IDS = [
  'barn',
  'silo',
  'trash',
  'bakery',
  'data-center',
  'chicken-area',
  'cattle-area',
  'cold-cellar',
  'pier',
  'well',
  'dog-house',
  'egg-storage',
  'bread-storage',
  'milk-storage',
] as const;

/**
 * Stable signature of the purchase-driven occluders. Compare successive keys
 * to re-bake terrain AO only when a building/yard was built or removed.
 */
export function getTerrainAOKey(
  purchases: PurchaseLevels | null | undefined,
): string {
  if (!purchases) {
    return '';
  }
  return TERRAIN_AO_PURCHASE_IDS.map((id) => purchases[id] ?? 0).join(',');
}

/**
 * Writes the AO shade into the terrain geometry's RGB `color` attribute.
 * Only the flat top faces (world y === 0) are darkened; the diorama side
 * walls keep full brightness so the slab reads as its own material. The
 * attribute is reused in place when present so re-baking after a purchase
 * uploads only the color buffer.
 */
export function applyTerrainVertexAO(
  geometry: THREE.BufferGeometry,
  layout: IslandLayout = generateIslandLayout(),
  purchases: PurchaseLevels | null = null,
): void {
  const position = geometry.getAttribute('position');
  const count = position.count;
  const occluders = [
    ...buildStaticOccluders(layout),
    ...(purchases ? buildPurchaseOccluders(purchases) : []),
  ];
  const existing = geometry.getAttribute('color');
  const color =
    existing && existing.itemSize === 3 && existing.count === count
      ? (existing as THREE.BufferAttribute)
      : new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  if (color !== existing) {
    geometry.setAttribute('color', color);
  }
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
    color.setXYZ(index, shade, shade, shade);
  }
  color.needsUpdate = true;
}
