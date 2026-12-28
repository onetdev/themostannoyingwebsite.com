import { buildSurfaceMap, generateIslandLayout } from '#/game';
import type { FarmWorld } from '#/render/core/world';
import { createPerimeterFence } from '#/render/models/fence';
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
  return { gate };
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
