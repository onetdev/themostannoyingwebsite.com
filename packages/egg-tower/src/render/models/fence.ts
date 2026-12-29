import {
  FENCE_STRIP_TILES,
  PERIMETER_FENCE_RUNS,
  type TileRect,
  tileRectToWorld,
} from '#/game';
import { FARM_BOUNDS } from '#/game/layout/positions';
import { addMesh } from '#/render/core/mesh';
import type { FarmWorld } from '#/render/core/world';

const FENCE_POST_SPACING = 1.9;
const FENCE_POST_HEIGHT = 0.78;
const FENCE_POST_SCALE = 0.2;
const FENCE_RAIL_HEIGHT = 0.5;
const FENCE_RAIL_THICKNESS = 0.1;
const FENCE_LOW_RAIL_HEIGHT = 0.26;

/** Fence runs sit exactly on the outer tile edges of the farm bounds. */
export const FENCE_MIN_X = FARM_BOUNDS.minX;
export const FENCE_MAX_X = FARM_BOUNDS.maxX;
export const FENCE_MIN_Z = FARM_BOUNDS.minZ;
export const FENCE_MAX_Z = FARM_BOUNDS.maxZ;

/** The off-grid fence strip is thinner than a rail; keep rails readable. */
const RAIL_THICKNESS = Math.max(FENCE_RAIL_THICKNESS, FENCE_STRIP_TILES);

interface FenceSegmentOptions {
  axis: 'x' | 'z';
  fixed: number;
  from: number;
  length: number;
}

function addFenceSegment(world: FarmWorld, options: FenceSegmentOptions) {
  const { gl, scene, geometries, materials } = world;
  const { axis, fixed, from, length } = options;
  const center = from + length / 2;
  const scaleX = axis === 'x' ? length : RAIL_THICKNESS;
  const scaleZ = axis === 'x' ? RAIL_THICKNESS : length;
  const position: [number, number, number] =
    axis === 'x'
      ? [center, FENCE_RAIL_HEIGHT, fixed]
      : [fixed, FENCE_RAIL_HEIGHT, center];

  const railScale: [number, number, number] = [scaleX, RAIL_THICKNESS, scaleZ];
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.fence,
    position,
    scale: railScale,
  });
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.fence,
    position: [position[0], FENCE_LOW_RAIL_HEIGHT, position[2]],
    scale: railScale,
  });

  const postCount = Math.max(1, Math.round(length / FENCE_POST_SPACING));
  for (let index = 0; index <= postCount; index += 1) {
    const at = from + length * (index / postCount);
    const postPosition: [number, number, number] =
      axis === 'x'
        ? [at, FENCE_POST_HEIGHT / 2, fixed]
        : [fixed, FENCE_POST_HEIGHT / 2, at];
    addMesh(gl, {
      parent: scene,
      geometry: geometries.box,
      program: materials.fence,
      position: postPosition,
      scale: [FENCE_POST_SCALE, FENCE_POST_HEIGHT, FENCE_POST_SCALE],
    });
  }
}

/**
 * Draws one named fence run. A run is drawn along its long axis at the center
 * of the shared 0.2-tile strip, so gate gaps and stand openings authored in the
 * tile data reappear in the render without a second coordinate table.
 */
function addFenceRun(
  world: FarmWorld,
  run: Pick<TileRect, 'tx' | 'tz' | 'tw' | 'td'>,
) {
  const bounds = tileRectToWorld(run);
  const width = bounds.maxX - bounds.minX;
  const depth = bounds.maxZ - bounds.minZ;
  const axis: 'x' | 'z' = width >= depth ? 'x' : 'z';
  if (axis === 'x') {
    addFenceSegment(world, {
      axis,
      fixed: (bounds.minZ + bounds.maxZ) / 2,
      from: bounds.minX,
      length: width,
    });
    return;
  }
  addFenceSegment(world, {
    axis,
    fixed: (bounds.minX + bounds.maxX) / 2,
    from: bounds.minZ,
    length: depth,
  });
}

export function createPerimeterFence(world: FarmWorld) {
  // The south fence leaves openings for the closed 2-tile gate and the sales
  // stand because `PERIMETER_FENCE_RUNS` splits the strip around them.
  for (const run of PERIMETER_FENCE_RUNS) {
    addFenceRun(world, run);
  }
}
