import { simulationConfig } from '#/config';
import type { RectObstacle } from '#/game/sim/collision';
import type { Vec2 } from '#/game/types';
import { tileRectToWorld } from './grid';
import { FARM_TILE_BOUNDS, TILE_PATH_RECTS } from './tile-map';

export interface PathPatch {
  x: number;
  z: number;
  width: number;
  depth: number;
}

/**
 * Dirt walkway patches painted on the grass. They overlap into one connected
 * loop linking the stand, gate, kitchen, coop front/pads, pond, data-center
 * lot, silo, dairy, wheat-field entrance, trash point and homes. Shared with
 * rendering so employee routing and visuals match exactly.
 */
export const FARM_PATH_PATCHES: readonly PathPatch[] = TILE_PATH_RECTS.map(
  (rect) => {
    const { minX, maxX, minZ, maxZ } = tileRectToWorld(rect);
    return {
      x: (minX + maxX) / 2,
      z: (minZ + maxZ) / 2,
      width: maxX - minX,
      depth: maxZ - minZ,
    };
  },
);

/**
 * How far (in path-grid rings) an off-dirt point snaps to the nearest walkable
 * dirt cell. The farthest authored pad (auto-collector, 4.3 tiles off the south
 * walk) needs about 18 rings at the 0.25-tile grid step.
 */
const MAX_SNAP_RING = 26;

/**
 * True when the point lies on the dirt network. With a positive margin the
 * whole margin-sized cross around the point must stay on dirt, so ramps that
 * cross the shared seam between two adjacent tile patches still count.
 */
export function isPointOnPath(
  point: Vec2,
  patches: readonly PathPatch[] = FARM_PATH_PATCHES,
  margin = 0,
): boolean {
  const inPatch = (x: number, z: number) =>
    patches.some(
      (patch) =>
        Math.abs(x - patch.x) <= patch.width / 2 &&
        Math.abs(z - patch.z) <= patch.depth / 2,
    );
  if (margin <= 0) {
    return inPatch(point.x, point.z);
  }
  return [
    [point.x, point.z],
    [point.x - margin, point.z],
    [point.x + margin, point.z],
    [point.x, point.z - margin],
    [point.x, point.z + margin],
  ].every(([x, z]) => inPatch(x, z));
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
  const minX = FARM_TILE_BOUNDS.minTX + 0.5;
  const maxX = FARM_TILE_BOUNDS.maxTX - 0.5;
  const minZ = FARM_TILE_BOUNDS.minTZ - 0.6;
  const maxZ = FARM_TILE_BOUNDS.maxTZ + 0.3;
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
        isPointOnPath(
          point,
          FARM_PATH_PATCHES,
          simulationConfig.navigation.pathMargin,
        ) &&
        !inObstacle(point.x, point.z, obstacles)
      ) {
        walkable[row * cols + col] = 1;
      }
    }
  }
  return { walkable, cols, rows };
}

interface RingCell {
  col: number;
  row: number;
}

function ringCells(
  colCenter: number,
  rowCenter: number,
  ring: number,
): RingCell[] {
  const cells: RingCell[] = [];
  for (let dRow = -ring; dRow <= ring; dRow += 1) {
    for (let dCol = -ring; dCol <= ring; dCol += 1) {
      if (Math.abs(dRow) !== ring && Math.abs(dCol) !== ring) {
        continue;
      }
      cells.push({ col: colCenter + dCol, row: rowCenter + dRow });
    }
  }
  return cells;
}

function inGridBounds(grid: WalkableGrid, cell: RingCell): boolean {
  return (
    cell.col >= 0 &&
    cell.row >= 0 &&
    cell.col < grid.cols &&
    cell.row < grid.rows
  );
}

function bestWalkableCellOnRing(
  grid: WalkableGrid,
  point: Vec2,
  center: RingCell,
  ring: number,
): { index: number; distance: number } | null {
  let best: { index: number; distance: number } | null = null;
  for (const cell of ringCells(center.col, center.row, ring)) {
    if (!inGridBounds(grid, cell)) {
      continue;
    }
    const index = cell.row * grid.cols + cell.col;
    if (!grid.walkable[index]) {
      continue;
    }
    const centerPoint = cellCenter(cell.col, cell.row);
    const distance = Math.hypot(
      centerPoint.x - point.x,
      centerPoint.z - point.z,
    );
    if (best === null || distance < best.distance) {
      best = { index, distance };
    }
  }
  return best;
}

function nearestWalkableCell(grid: WalkableGrid, point: Vec2): number | null {
  const colCenter = Math.round((point.x - PATH_GRID.minX) / PATH_GRID.step);
  const rowCenter = Math.round((point.z - PATH_GRID.minZ) / PATH_GRID.step);
  let best: number | null = null;
  let bestDist = Infinity;
  // Walk out ring by ring. Ring cells all sit at least `ring * step` away from
  // the snap origin, so once that lower bound exceeds the best cell found, no
  // later ring can improve on it.
  for (let ring = 0; ring <= MAX_SNAP_RING; ring += 1) {
    const candidate = bestWalkableCellOnRing(
      grid,
      point,
      { col: colCenter, row: rowCenter },
      ring,
    );
    if (candidate !== null) {
      if (candidate.distance < bestDist) {
        bestDist = candidate.distance;
        best = candidate.index;
      }
      if ((ring + 1) * PATH_GRID.step > bestDist) {
        break;
      }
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

interface StepQuery {
  grid: WalkableGrid;
  closed: Uint8Array;
  col: number;
  row: number;
  delta: readonly [number, number];
}

/** True when a neighbor cell is in-bounds, open, and not a blocked corner. */
function canStepTo({ grid, closed, col, row, delta }: StepQuery): boolean {
  const [dx, dz] = delta;
  const nCol = col + dx;
  const nRow = row + dz;
  if (nCol < 0 || nRow < 0 || nCol >= grid.cols || nRow >= grid.rows) {
    return false;
  }
  const nIndex = nRow * grid.cols + nCol;
  if (!grid.walkable[nIndex] || closed[nIndex]) {
    return false;
  }
  const isDiagonal = dx !== 0 && dz !== 0;
  if (!isDiagonal) {
    return true;
  }
  // Prevent cutting through blocked corners.
  return (
    grid.walkable[row * grid.cols + nCol] === 1 &&
    grid.walkable[nRow * grid.cols + col] === 1
  );
}

function relaxNeighbors(context: RelaxContext, current: OpenNode): void {
  const { grid, cameFrom, gScore, closed, open } = context;
  const { cols } = grid;
  const col = current.index % cols;
  const row = Math.floor(current.index / cols);
  for (const delta of NEIGHBOR_DIRECTIONS) {
    const [dx, dz] = delta;
    if (!canStepTo({ grid, closed, col, row, delta })) {
      continue;
    }
    const nIndex = (row + dz) * cols + (col + dx);
    const isDiagonal = dx !== 0 && dz !== 0;
    const tentative = current.g + (isDiagonal ? Math.SQRT2 : 1);
    if (tentative >= gScore[nIndex]) {
      continue;
    }
    gScore[nIndex] = tentative;
    cameFrom[nIndex] = current.index;
    open.push({ index: nIndex, f: tentative, g: tentative });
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

/**
 * True when the whole straight segment stays on the dirt network (crossing
 * seams between overlapping/adjacent tile patches is allowed) and avoids
 * every obstacle footprint.
 */
function lineOfSight(
  from: Vec2,
  to: Vec2,
  obstacles: readonly RectObstacle[],
): boolean {
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const steps = Math.max(1, Math.ceil(distance / 0.03));
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    const x = from.x + (to.x - from.x) * t;
    const z = from.z + (to.z - from.z) * t;
    if (
      !isPointOnPath(
        { x, z },
        FARM_PATH_PATCHES,
        simulationConfig.navigation.pathMargin,
      ) ||
      inObstacle(x, z, obstacles)
    ) {
      return false;
    }
  }
  return true;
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

/**
 * Plans a dirt-only route between two points.
 *
 * The whole traversed route stays on the authored dirt network, which keeps
 * hired employees on the map's dirt strips. Both endpoints snap to the nearest
 * walkable dirt cell, so service points that sit beside the dirt (pads, gates,
 * the coop front) are served from the closest reachable dirt cell instead of
 * growing extra path strips.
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
