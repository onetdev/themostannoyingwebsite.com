import type { RectObstacle } from './collision';
import type { Vec2 } from './types';

export interface PathPatch {
  x: number;
  z: number;
  width: number;
  depth: number;
}

/**
 * Dirt walkway patches painted on the grass. They overlap into one connected
 * loop linking the stand, gate, kitchen, all three coop fronts/pads, pond,
 * skyscraper lot, silo, dairy, cornfield entrance, trash point and homes.
 * Shared with rendering so employee routing and visuals match exactly.
 */
export const FARM_PATH_PATCHES: readonly PathPatch[] = [
  // Front approach along the fence linking the stand, gate and yard.
  { x: 0, z: 5.85, width: 32, depth: 0.95 },
  // Main north-south spine from the gate up to the cornfield track.
  { x: 0.6, z: -2.4, width: 0.9, depth: 17 },
  // Link the stand straight up to the barn kitchen.
  { x: -3.4, z: 1.4, width: 0.9, depth: 8.2 },
  // Branch from the stand link across to the main spine.
  { x: -1.4, z: -2.6, width: 4.2, depth: 0.85 },
  // Branch to the barn kitchen window.
  { x: -5.0, z: -2.6, width: 5.4, depth: 0.85 },
  // East link between the two coop columns and their front corridors.
  { x: 6.5, z: -4.3, width: 0.9, depth: 12.5 },
  // Horizontal connector from the main spine to the east link.
  { x: 3.35, z: -4.3, width: 6.0, depth: 0.85 },
  // North-south link from the kitchen branch up to the skyscraper corridor.
  { x: -4.9, z: -5.15, width: 0.9, depth: 6.0 },
  // Skyscraper corridor (lot pad before the tower exists).
  { x: -4.9, z: -7.7, width: 4.2, depth: 0.85 },
  // Corridor to the post-level-1 pad beside the tower and the main spine.
  { x: -1.6, z: -7.7, width: 4.3, depth: 0.85 },
  // Vertical link from the corridor down to the pad's own frontage.
  { x: -2.0, z: -5.5, width: 0.9, depth: 5.6 },
  // Front corridors for the three coops (back-left, back-right, front-left).
  { x: 3.7, z: -6.25, width: 5.8, depth: 0.85 },
  { x: 3.7, z: -1.15, width: 5.8, depth: 0.85 },
  { x: 9.0, z: -6.25, width: 4.8, depth: 0.85 },
  // Pond approach from the front walkway.
  { x: 8.2, z: 4.6, width: 0.9, depth: 2.8 },
  // Short spur through the gate opening to the customer lane.
  { x: 3.6, z: 6.45, width: 1.4, depth: 1.4 },
  // Spur from the stand/kitchen link east to the trash point.
  { x: -4.2, z: 0.0, width: 1.9, depth: 0.9 },
  // Spur from the main spine west to the silo and its pad.
  { x: -0.8, z: -4.2, width: 3.0, depth: 0.9 },
  // Spur from the stand link west to the dairy gate and pad.
  { x: -6.6, z: 4.5, width: 6.8, depth: 0.9 },
  // Apron linking the east link to the bakery annex.
  { x: 8.2, z: -3.4, width: 5.2, depth: 0.9 },
  // Track along the cornfield front linking the spine, east link and clumps.
  { x: 0, z: -10.85, width: 20.4, depth: 1.0 },
  // Housing pads beside the coops and trash point.
  { x: 2.0, z: -1.15, width: 3.0, depth: 1.2 },
  { x: -3.6, z: 0.0, width: 1.4, depth: 0.9 },
];

export const PATH_MARGIN = 0.08;

export function isPointOnPath(
  point: Vec2,
  patches: readonly PathPatch[] = FARM_PATH_PATCHES,
  margin = 0,
): boolean {
  return patches.some(
    (patch) =>
      Math.abs(point.x - patch.x) <= patch.width / 2 - margin &&
      Math.abs(point.z - patch.z) <= patch.depth / 2 - margin,
  );
}

function rectsOverlap(a: PathPatch, b: PathPatch): boolean {
  return (
    Math.abs(a.x - b.x) <= (a.width + b.width) / 2 &&
    Math.abs(a.z - b.z) <= (a.depth + b.depth) / 2
  );
}

/** True when every path patch overlaps at least one other, forming one net. */
export function arePathsConnected(patches: readonly PathPatch[]): boolean {
  if (patches.length <= 1) return true;
  const visited = new Set<number>([0]);
  const queue = [0];
  while (queue.length > 0) {
    const current = queue.pop();
    if (current === undefined) break;
    patches.forEach((patch, index) => {
      if (visited.has(index)) return;
      const other = patches[current];
      if (other && rectsOverlap(other, patch)) {
        visited.add(index);
        queue.push(index);
      }
    });
  }
  return visited.size === patches.length;
}

interface GridSpec {
  step: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cols: number;
  rows: number;
}

const PATH_GRID: GridSpec = (() => {
  const step = 0.25;
  const minX = -11.5;
  const maxX = 11.5;
  const minZ = -12.6;
  const maxZ = 6.3;
  return {
    step,
    minX,
    maxX,
    minZ,
    maxZ,
    cols: Math.round((maxX - minX) / step) + 1,
    rows: Math.round((maxZ - minZ) / step) + 1,
  };
})();

function inObstacle(
  x: number,
  z: number,
  obstacles: readonly RectObstacle[],
): boolean {
  return obstacles.some(
    (obstacle) =>
      x > obstacle.minX &&
      x < obstacle.maxX &&
      z > obstacle.minZ &&
      z < obstacle.maxZ,
  );
}

function cellCenter(col: number, row: number): Vec2 {
  return {
    x: PATH_GRID.minX + col * PATH_GRID.step,
    z: PATH_GRID.minZ + row * PATH_GRID.step,
  };
}

interface WalkableGrid {
  walkable: Uint8Array;
  cols: number;
  rows: number;
}

function buildWalkableGrid(obstacles: readonly RectObstacle[]): WalkableGrid {
  const { cols, rows } = PATH_GRID;
  const walkable = new Uint8Array(cols * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const point = cellCenter(col, row);
      if (
        isPointOnPath(point, FARM_PATH_PATCHES, PATH_MARGIN) &&
        !inObstacle(point.x, point.z, obstacles)
      ) {
        walkable[row * cols + col] = 1;
      }
    }
  }
  return { walkable, cols, rows };
}

function nearestWalkableCell(grid: WalkableGrid, point: Vec2): number | null {
  const { cols, rows, walkable } = grid;
  const colCenter = Math.round((point.x - PATH_GRID.minX) / PATH_GRID.step);
  const rowCenter = Math.round((point.z - PATH_GRID.minZ) / PATH_GRID.step);
  let best: number | null = null;
  let bestDist = Infinity;
  const maxRing = 14;
  for (let ring = 0; ring <= maxRing; ring += 1) {
    for (let dRow = -ring; dRow <= ring; dRow += 1) {
      for (let dCol = -ring; dCol <= ring; dCol += 1) {
        if (Math.abs(dRow) !== ring && Math.abs(dCol) !== ring) {
          continue;
        }
        const col = colCenter + dCol;
        const row = rowCenter + dRow;
        if (col < 0 || row < 0 || col >= cols || row >= rows) {
          continue;
        }
        const index = row * cols + col;
        if (!walkable[index]) {
          continue;
        }
        const center = cellCenter(col, row);
        const dist = Math.hypot(center.x - point.x, center.z - point.z);
        if (dist < bestDist) {
          bestDist = dist;
          best = index;
        }
      }
    }
    if (best !== null && ring > 0) {
      break;
    }
  }
  return best;
}

interface OpenNode {
  index: number;
  f: number;
  g: number;
}

const NEIGHBOR_DIRECTIONS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

function lowerOpenNode(open: OpenNode[]): OpenNode | undefined {
  let bestPos = 0;
  for (let i = 1; i < open.length; i += 1) {
    const candidate = open[i];
    const currentBest = open[bestPos];
    if (candidate && currentBest && candidate.f < currentBest.f) {
      bestPos = i;
    }
  }
  return open.splice(bestPos, 1)[0];
}

interface RelaxContext {
  grid: WalkableGrid;
  cameFrom: Int32Array;
  gScore: Float64Array;
  closed: Uint8Array;
  open: OpenNode[];
}

function relaxNeighbors(context: RelaxContext, current: OpenNode): void {
  const { grid, cameFrom, gScore, closed, open } = context;
  const { cols, rows, walkable } = grid;
  const col = current.index % cols;
  const row = Math.floor(current.index / cols);
  for (const [dx, dz] of NEIGHBOR_DIRECTIONS) {
    const nCol = col + dx;
    const nRow = row + dz;
    if (nCol < 0 || nRow < 0 || nCol >= cols || nRow >= rows) {
      continue;
    }
    const nIndex = nRow * cols + nCol;
    if (!walkable[nIndex] || closed[nIndex]) {
      continue;
    }
    const isDiagonal = dx !== 0 && dz !== 0;
    if (isDiagonal) {
      // Prevent cutting through blocked corners.
      if (!walkable[row * cols + nCol] || !walkable[nRow * cols + col]) {
        continue;
      }
    }
    const tentative = current.g + (isDiagonal ? Math.SQRT2 : 1);
    if (tentative < gScore[nIndex]) {
      gScore[nIndex] = tentative;
      cameFrom[nIndex] = current.index;
      open.push({ index: nIndex, f: tentative, g: tentative });
    }
  }
}

function aStar(
  grid: WalkableGrid,
  startIndex: number,
  goalIndex: number,
): number[] | null {
  const { cols, rows } = grid;
  const size = cols * rows;
  const gScore = new Float64Array(size).fill(Infinity);
  const cameFrom = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size);
  const open: OpenNode[] = [];
  const goalCol = goalIndex % cols;
  const goalRow = Math.floor(goalIndex / cols);
  const heuristic = (index: number) =>
    Math.hypot((index % cols) - goalCol, Math.floor(index / cols) - goalRow);
  gScore[startIndex] = 0;
  open.push({ index: startIndex, f: heuristic(startIndex), g: 0 });

  while (open.length > 0) {
    const current = lowerOpenNode(open);
    if (!current || closed[current.index]) {
      continue;
    }
    closed[current.index] = 1;
    if (current.index === goalIndex) {
      break;
    }
    relaxNeighbors({ grid, cameFrom, gScore, closed, open }, current);
  }

  if (startIndex !== goalIndex && cameFrom[goalIndex] === -1) {
    return null;
  }
  const path: number[] = [];
  let cursor = goalIndex;
  while (cursor !== -1 && cursor !== startIndex) {
    path.push(cursor);
    cursor = cameFrom[cursor] ?? -1;
  }
  path.push(startIndex);
  path.reverse();
  return path;
}

function pointInPatch(point: Vec2, patch: PathPatch, margin: number): boolean {
  return (
    Math.abs(point.x - patch.x) <= patch.width / 2 - margin &&
    Math.abs(point.z - patch.z) <= patch.depth / 2 - margin
  );
}

function segmentInPatch(
  from: Vec2,
  to: Vec2,
  patch: PathPatch,
  obstacles: readonly RectObstacle[],
): boolean {
  if (
    !pointInPatch(from, patch, PATH_MARGIN) ||
    !pointInPatch(to, patch, PATH_MARGIN)
  ) {
    return false;
  }
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const steps = Math.max(1, Math.ceil(distance / 0.03));
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    const x = from.x + (to.x - from.x) * t;
    const z = from.z + (to.z - from.z) * t;
    if (
      !pointInPatch({ x, z }, patch, PATH_MARGIN) ||
      inObstacle(x, z, obstacles)
    ) {
      return false;
    }
  }
  return true;
}

/**
 * True when the whole straight segment stays inside one dirt patch (so a
 * simplified route can never cut across grass between two touching patches)
 * and avoids every obstacle footprint.
 */
function lineOfSight(
  from: Vec2,
  to: Vec2,
  obstacles: readonly RectObstacle[],
): boolean {
  return FARM_PATH_PATCHES.some((patch) =>
    segmentInPatch(from, to, patch, obstacles),
  );
}

function simplifyPath(
  points: readonly Vec2[],
  obstacles: readonly RectObstacle[],
): Vec2[] {
  if (points.length <= 2) {
    return [...points];
  }
  const result: Vec2[] = [points[0] as Vec2];
  let anchor = 0;
  for (let index = 2; index < points.length; index += 1) {
    const a = points[anchor];
    const c = points[index];
    if (!a || !c || !lineOfSight(a, c, obstacles)) {
      const previous = points[index - 1];
      if (previous) {
        result.push(previous);
      }
      anchor = index - 1;
    }
  }
  const last = points[points.length - 1];
  if (last) {
    result.push(last);
  }
  return result;
}

export interface DirtPathPlanner {
  plan(from: Vec2, to: Vec2, obstacles: readonly RectObstacle[]): Vec2[];
}

/**
 * Plans a path that only travels on dirt patches and avoids obstacle
 * footprints. Both endpoints are snapped to the nearest walkable dirt cell.
 */
export function planDirtPath(
  from: Vec2,
  to: Vec2,
  obstacles: readonly RectObstacle[] = [],
): Vec2[] {
  const grid = buildWalkableGrid(obstacles);
  const startIndex = nearestWalkableCell(grid, from);
  const goalIndex = nearestWalkableCell(grid, to);
  if (startIndex === null || goalIndex === null) {
    return [];
  }
  const raw = aStar(grid, startIndex, goalIndex);
  if (!raw) {
    return [];
  }
  const points: Vec2[] = raw.map((index) => {
    const col = index % grid.cols;
    const row = Math.floor(index / grid.cols);
    return cellCenter(col, row);
  });
  const goalCenter = cellCenter(
    goalIndex % grid.cols,
    Math.floor(goalIndex / grid.cols),
  );
  // Finish exactly on the destination when it is on dirt and reachable.
  if (
    isPointOnPath(to, FARM_PATH_PATCHES, 0) &&
    !inObstacle(to.x, to.z, obstacles)
  ) {
    if (lineOfSight(points[points.length - 1] ?? to, to, obstacles)) {
      points.push({ x: to.x, z: to.z });
    } else if (Math.hypot(goalCenter.x - to.x, goalCenter.z - to.z) < 0.6) {
      points.push({ x: to.x, z: to.z });
    }
  }
  const simplified = simplifyPath(points, obstacles);
  const first = simplified[0];
  // Drop the starting cell when the employee already stands right on it and
  // it would just cause a tiny backward step.
  if (
    first &&
    simplified.length > 1 &&
    Math.hypot(first.x - from.x, first.z - from.z) < 0.05
  ) {
    simplified.shift();
  }
  return simplified;
}
