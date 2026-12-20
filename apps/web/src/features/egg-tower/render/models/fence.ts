import { FARM_BOUNDS, FARM_LAYOUT } from '../../game';
import { addMesh } from '../core/mesh';
import type { FarmWorld } from '../core/world';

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

interface FenceGap {
  center: number;
  halfWidth: number;
}

interface FenceRunOptions {
  axis: 'x' | 'z';
  fixed: number;
  from: number;
  to: number;
  gaps?: FenceGap[];
}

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
  const scaleX = axis === 'x' ? length : FENCE_RAIL_THICKNESS;
  const scaleZ = axis === 'x' ? FENCE_RAIL_THICKNESS : length;
  const position: [number, number, number] =
    axis === 'x'
      ? [center, FENCE_RAIL_HEIGHT, fixed]
      : [fixed, FENCE_RAIL_HEIGHT, center];

  const railScale: [number, number, number] = [
    scaleX,
    FENCE_RAIL_THICKNESS,
    scaleZ,
  ];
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

function buildFenceSegments(
  from: number,
  to: number,
  gaps: readonly FenceGap[],
): Array<[number, number]> {
  const sorted = [...gaps].sort((a, b) => a.center - b.center);
  const segments: Array<[number, number]> = [];
  let cursor = from;
  for (const gap of sorted) {
    const gapStart = gap.center - gap.halfWidth;
    const gapEnd = gap.center + gap.halfWidth;
    if (gapStart > cursor) {
      segments.push([cursor, Math.min(gapStart, to)]);
    }
    cursor = Math.max(cursor, gapEnd);
  }
  if (cursor < to) {
    segments.push([cursor, to]);
  }
  return segments;
}

function addFenceRun(world: FarmWorld, options: FenceRunOptions) {
  const { axis, fixed, from, to, gaps = [] } = options;
  if (to - from <= 0) {
    return;
  }

  const segments = buildFenceSegments(from, to, gaps);

  for (const [segmentFrom, segmentTo] of segments) {
    const segmentLength = segmentTo - segmentFrom;
    if (segmentLength <= 0.15) {
      continue;
    }
    addFenceSegment(world, {
      axis,
      fixed,
      from: segmentFrom,
      length: segmentLength,
    });
  }
}

export function createPerimeterFence(world: FarmWorld) {
  // South fence leaves openings for the closed 2-tile gate and the sales stand
  // so customers are not trading through rails.
  addFenceRun(world, {
    axis: 'x',
    fixed: FENCE_MAX_Z,
    from: FENCE_MIN_X,
    to: FENCE_MAX_X,
    gaps: [
      {
        center: FARM_LAYOUT.gate.x,
        halfWidth: FARM_LAYOUT.gate.width / 2,
      },
      {
        center: FARM_LAYOUT.market.x,
        halfWidth: 2.1,
      },
    ],
  });
  addFenceRun(world, {
    axis: 'z',
    fixed: FENCE_MIN_X,
    from: FENCE_MIN_Z,
    to: FENCE_MAX_Z,
  });
  addFenceRun(world, {
    axis: 'z',
    fixed: FENCE_MAX_X,
    from: FENCE_MIN_Z,
    to: FENCE_MAX_Z,
  });
}
