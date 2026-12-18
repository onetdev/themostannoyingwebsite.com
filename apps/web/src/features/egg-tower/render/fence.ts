import { addMesh } from './mesh';
import type { FarmWorld } from './world';

const FENCE_POST_SPACING = 2.2;
const FENCE_POST_HEIGHT = 0.75;
const FENCE_POST_SCALE = 0.2;
const FENCE_RAIL_HEIGHT = 0.52;
const FENCE_RAIL_THICKNESS = 0.1;
const FENCE_LOW_RAIL_HEIGHT = 0.28;
const FENCE_MIN_X = -10;
const FENCE_MAX_X = 10.2;
const FENCE_MIN_Z = -7.6;
const FENCE_MAX_Z = 6;

interface FenceRunOptions {
  axis: 'x' | 'z';
  fixed: number;
  from: number;
  to: number;
  gapAt?: { center: number; halfWidth: number };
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

function addFenceRun(world: FarmWorld, options: FenceRunOptions) {
  const { axis, fixed, from, to, gapAt } = options;
  if (to - from <= 0) {
    return;
  }

  const segments: Array<[number, number]> = gapAt
    ? [
        [from, gapAt.center - gapAt.halfWidth],
        [gapAt.center + gapAt.halfWidth, to],
      ]
    : [[from, to]];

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
  addFenceRun(world, {
    axis: 'x',
    fixed: FENCE_MIN_Z,
    from: FENCE_MIN_X,
    to: FENCE_MAX_X,
  });
  addFenceRun(world, {
    axis: 'x',
    fixed: FENCE_MAX_Z,
    from: FENCE_MIN_X,
    to: FENCE_MAX_X,
  });
  addFenceRun(world, {
    axis: 'z',
    fixed: FENCE_MIN_X,
    from: FENCE_MIN_Z,
    to: FENCE_MAX_Z,
  });
  // Opening toward the market path on the east edge.
  addFenceRun(world, {
    axis: 'z',
    fixed: FENCE_MAX_X,
    from: FENCE_MIN_Z,
    to: FENCE_MAX_Z,
    gapAt: { center: 4.5, halfWidth: 0.9 },
  });
}
