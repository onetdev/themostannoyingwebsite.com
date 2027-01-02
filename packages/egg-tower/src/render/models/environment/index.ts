import {
  buildSurfaceMap,
  generateIslandLayout,
  type IslandLayout,
  type PurchaseLevels,
} from '#/game';
import type { FarmWorld } from '#/render/core/world';
import { createPerimeterFence } from '#/render/models/fence';
import {
  applyTerrainVertexAO,
  getTerrainAOKey,
} from '#/render/world/terrain-ao';
import { createWindUniforms } from '#/render/world/wind';
import { addGate, type GateLeaves } from './gate';
import { addPond } from './pond';
import { addRoadMarkings } from './road';
import { addTerrain } from './terrain';
import {
  addApronVegetation,
  addWheatField,
  addWildflowers,
} from './vegetation';

export type { GateLeaves } from './gate';
export { updateEnvironmentBackdrop } from './terrain';

export interface StaticEnvironment {
  gate: GateLeaves;
  layout: IslandLayout;
  /** Purchases signature the terrain AO was last baked for. */
  terrainAOKey: string;
}

export function createStaticEnvironment(world: FarmWorld): StaticEnvironment {
  const seed = world.islandSeed;
  const layout = generateIslandLayout(seed);
  const surfaceMap = buildSurfaceMap(layout);
  const water = addTerrain(world, surfaceMap);
  world.water = water;
  world.wind = world.wind ?? createWindUniforms();

  addRoadMarkings(world, layout);
  addWheatField(world);
  addPond(world);
  const gate = addGate(world);

  addWildflowers(world);
  createPerimeterFence(world);
  addApronVegetation(world, layout);
  world.surfaceMap = surfaceMap;
  return { gate, layout, terrainAOKey: getTerrainAOKey(null) };
}

/**
 * Re-bakes the terrain vertex AO when purchase-driven occluders (buildings,
 * yard fences, props) appear or disappear. Cheap no-op while purchases are
 * unchanged, which is the common case every frame.
 */
export function syncTerrainAO(
  world: FarmWorld,
  environment: StaticEnvironment,
  purchases: PurchaseLevels,
): void {
  const key = getTerrainAOKey(purchases);
  if (key === environment.terrainAOKey) {
    return;
  }
  environment.terrainAOKey = key;
  applyTerrainVertexAO(world.geometries.island, environment.layout, purchases);
}

export interface StaticEnvironmentSyncOptions {
  gateOpen?: number;
}

export function updateStaticEnvironment(
  environment: StaticEnvironment,
  options: StaticEnvironmentSyncOptions = {},
): void {
  const gateOpen = options.gateOpen ?? 0;
  const angle = Math.min(1, Math.max(0, gateOpen)) * 1.35;
  environment.gate.left.rotation.y = angle;
  environment.gate.right.rotation.y = -angle;
}
