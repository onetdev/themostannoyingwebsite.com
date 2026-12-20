import { clampWorkerToFarmBounds, FARM_BOUNDS } from '../config';
import type { Vec2 } from '../types';
import { type RectObstacle, WORKER_RADIUS } from './collision';

/**
 * Click-to-move pathfinding for the worker.
 *
 * Unlike employees (who may only walk on the dirt path network), the player
 * can walk anywhere on the farm grass. This grid A* routes the worker around
 * every active building footprint (expanded by the worker's radius) inside
 * the fenced farm bounds, then simplifies the route with line-of-sight checks
 * so the walk is a few long straight segments instead of a staircase.
 */

const GRID_STEP = 0.25;
const BLOCK_EPSILON = 0.01;
const CORNER_MARGIN = 0.02;

interface WorkerGrid {
  cols: number;
  rows: number;
  minX: number;
  minZ: number;
}

// The pathfinding grid spans the walkable (fence-inset) area so every
// waypoint stays clear of the perimeter fence by the worker radius.
const PATHS_MIN_X = FARM_BOUNDS.minX + WORKER_RADIUS;
const PATHS_MAX_X = FARM_BOUNDS.maxX - WORKER_RADIUS;
const PATHS_MIN_Z = FARM_BOUNDS.minZ + WORKER_RADIUS;
const PATHS_MAX_Z = FARM_BOUNDS.maxZ - WORKER_RADIUS;

const GRID: WorkerGrid = {
  cols: Math.round((PATHS_MAX_X - PATHS_MIN_X) / GRID_STEP) + 1,
  rows: Math.round((PATHS_MAX_Z - PATHS_MIN_Z) / GRID_STEP) + 1,
  minX: PATHS_MIN_X,
  minZ: PATHS_MIN_Z,
};

function blocked(point: Vec2, obstacles: readonly RectObstacle[]): boolean {
  const radius = WORKER_RADIUS - BLOCK_EPSILON;
  for (const obstacle of obstacles) {
    if (
      point.x > obstacle.minX - radius &&
      point.x < obstacle.maxX + radius &&
      point.z > obstacle.minZ - radius &&
      point.z < obstacle.maxZ + radius
    ) {
      return true;
    }
  }
  return false;
}

function inBounds(point: Vec2): boolean {
  const clamped = clampWorkerToFarmBounds(point);
  return (
    Math.abs(clamped.x - point.x) <= CORNER_MARGIN &&
    Math.abs(clamped.z - point.z) <= CORNER_MARGIN
  );
}

function cellIndex(col: number, row: number): number {
  return row * GRID.cols + col;
}

function cellCenter(col: number, row: number): Vec2 {
  return {
    x: GRID.minX + col * GRID_STEP,
    z: GRID.minZ + row * GRID_STEP,
  };
}

interface RingSearch {
  point: Vec2;
  centerCol: number;
  centerRow: number;
  ring: number;
  obstacles: readonly RectObstacle[];
}

function bestOpenCellOnRing({
  point,
  centerCol,
  centerRow,
  ring,
  obstacles,
}: RingSearch): number | null {
  let best: number | null = null;
  let bestDistance = Infinity;
  for (let dRow = -ring; dRow <= ring; dRow += 1) {
    for (let dCol = -ring; dCol <= ring; dCol += 1) {
      const onRing = Math.abs(dRow) === ring || Math.abs(dCol) === ring;
      const col = centerCol + dCol;
      const row = centerRow + dRow;
      if (
        !onRing ||
        col < 0 ||
        row < 0 ||
        col >= GRID.cols ||
        row >= GRID.rows
      ) {
        continue;
      }
      const center = cellCenter(col, row);
      if (blocked(center, obstacles)) {
        continue;
      }
      const distance = Math.hypot(center.x - point.x, center.z - point.z);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = cellIndex(col, row);
      }
    }
  }
  return best;
}

function nearestOpenCell(
  point: Vec2,
  obstacles: readonly RectObstacle[],
): number | null {
  const centerCol = Math.round((point.x - GRID.minX) / GRID_STEP);
  const centerRow = Math.round((point.z - GRID.minZ) / GRID_STEP);
  const maxRing = Math.max(GRID.cols, GRID.rows);
  for (let ring = 0; ring <= maxRing; ring += 1) {
    const best = bestOpenCellOnRing({
      point,
      centerCol,
      centerRow,
      ring,
      obstacles,
    });
    if (best !== null) {
      return best;
    }
  }
  return null;
}

interface HeapNode {
  index: number;
  f: number;
}

class MinHeap {
  private readonly items: HeapNode[] = [];

  public get size(): number {
    return this.items.length;
  }

  public push(node: HeapNode): void {
    const items = this.items;
    items.push(node);
    let child = items.length - 1;
    while (child > 0) {
      const parent = (child - 1) >> 1;
      const parentNode = items[parent];
      const childNode = items[child];
      if (!parentNode || !childNode || parentNode.f <= childNode.f) {
        break;
      }
      items[parent] = childNode;
      items[child] = parentNode;
      child = parent;
    }
  }

  public pop(): HeapNode | undefined {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (top && last && items.length > 0) {
      items[0] = last;
      this.siftDown(0);
    }
    return top;
  }

  private siftDown(start: number): void {
    const items = this.items;
    let parent = start;
    while (true) {
      const left = parent * 2 + 1;
      const right = left + 1;
      const smallest = this.smallestChild(parent, left, right);
      if (smallest === parent) {
        return;
      }
      const current = items[parent];
      const target = items[smallest];
      if (!current || !target) {
        return;
      }
      items[parent] = target;
      items[smallest] = current;
      parent = smallest;
    }
  }

  private smallestChild(parent: number, left: number, right: number): number {
    const items = this.items;
    const parentNode = items[parent];
    const leftNode = items[left];
    let smallest = parent;
    if (parentNode && leftNode && leftNode.f < parentNode.f) {
      smallest = left;
    }
    const rightNode = items[right];
    const current = items[smallest];
    if (rightNode && current && rightNode.f < current.f) {
      smallest = right;
    }
    return smallest;
  }
}

const DIRECTIONS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

interface SearchState {
  obstacles: readonly RectObstacle[];
  closed: Uint8Array;
  cameFrom: Int32Array;
  gScore: Float64Array;
  heap: MinHeap;
  heuristic: (index: number) => number;
}

interface CellStep {
  col: number;
  row: number;
  nextCol: number;
  nextRow: number;
  obstacles: readonly RectObstacle[];
}

function canEnterCell({
  col,
  row,
  nextCol,
  nextRow,
  obstacles,
}: CellStep): boolean {
  if (
    nextCol < 0 ||
    nextRow < 0 ||
    nextCol >= GRID.cols ||
    nextRow >= GRID.rows
  ) {
    return false;
  }
  const isDiagonal = col !== nextCol && row !== nextRow;
  if (
    isDiagonal &&
    // Prevent slipping diagonally through blocked corners.
    (blocked(cellCenter(nextCol, row), obstacles) ||
      blocked(cellCenter(col, nextRow), obstacles))
  ) {
    return false;
  }
  return !blocked(cellCenter(nextCol, nextRow), obstacles);
}

function expandNode(state: SearchState, index: number, g: number): void {
  const { obstacles, closed, cameFrom, gScore, heap, heuristic } = state;
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  for (const [dx, dz] of DIRECTIONS) {
    const nextCol = col + dx;
    const nextRow = row + dz;
    if (!canEnterCell({ col, row, nextCol, nextRow, obstacles })) {
      continue;
    }
    const nextIndex = cellIndex(nextCol, nextRow);
    if (closed[nextIndex]) {
      continue;
    }
    const tentative = g + (dx !== 0 && dz !== 0 ? Math.SQRT2 : 1);
    if (tentative < (gScore[nextIndex] ?? Infinity)) {
      gScore[nextIndex] = tentative;
      cameFrom[nextIndex] = index;
      heap.push({ index: nextIndex, f: tentative + heuristic(nextIndex) });
    }
  }
}

function aStar(
  startIndex: number,
  goalIndex: number,
  obstacles: readonly RectObstacle[],
): Vec2[] | null {
  const size = GRID.cols * GRID.rows;
  const gScore = new Float64Array(size).fill(Infinity);
  const cameFrom = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size);
  const heap = new MinHeap();
  const goalCenter = cellCenter(
    goalIndex % GRID.cols,
    Math.floor(goalIndex / GRID.cols),
  );
  const heuristic = (index: number) => {
    const center = cellCenter(index % GRID.cols, Math.floor(index / GRID.cols));
    return (
      Math.hypot(center.x - goalCenter.x, center.z - goalCenter.z) / GRID_STEP
    );
  };
  const search: SearchState = {
    obstacles,
    closed,
    cameFrom,
    gScore,
    heap,
    heuristic,
  };
  gScore[startIndex] = 0;
  heap.push({ index: startIndex, f: heuristic(startIndex) });
  while (heap.size > 0) {
    const current = heap.pop();
    if (!current || closed[current.index]) {
      continue;
    }
    closed[current.index] = 1;
    if (current.index === goalIndex) {
      break;
    }
    expandNode(search, current.index, gScore[current.index] ?? 0);
  }
  if (startIndex !== goalIndex && cameFrom[goalIndex] === -1) {
    return null;
  }
  const points: Vec2[] = [];
  let cursor = goalIndex;
  while (cursor !== -1) {
    points.push(cellCenter(cursor % GRID.cols, Math.floor(cursor / GRID.cols)));
    if (cursor === startIndex) {
      break;
    }
    cursor = cameFrom[cursor] ?? -1;
  }
  points.reverse();
  return points;
}

function segmentClear(
  from: Vec2,
  to: Vec2,
  obstacles: readonly RectObstacle[],
): boolean {
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const steps = Math.max(1, Math.ceil(distance / 0.05));
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    const point = {
      x: from.x + (to.x - from.x) * t,
      z: from.z + (to.z - from.z) * t,
    };
    if (!inBounds(point) || blocked(point, obstacles)) {
      return false;
    }
  }
  return true;
}

function simplify(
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
    if (!a || !c || !segmentClear(a, c, obstacles)) {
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
 * Plans a walkable route for the worker around active obstacles, returning
 * waypoints from `from` (exclusive) to `to` (inclusive). Returns an empty
 * array when no route exists (the caller can fall back to direct steering).
 */
export function planWorkerPath(
  from: Vec2,
  to: Vec2,
  obstacles: readonly RectObstacle[] = [],
): Vec2[] {
  if (
    !Number.isFinite(from.x) ||
    !Number.isFinite(from.z) ||
    !Number.isFinite(to.x) ||
    !Number.isFinite(to.z)
  ) {
    return [];
  }
  if (Math.hypot(to.x - from.x, to.z - from.z) < 0.01) {
    return [{ x: to.x, z: to.z }];
  }
  const startIndex = nearestOpenCell(from, obstacles);
  const goalIndex = nearestOpenCell(to, obstacles);
  if (startIndex === null || goalIndex === null) {
    return [];
  }
  const raw = aStar(startIndex, goalIndex, obstacles);
  if (!raw) {
    return [];
  }
  return buildRoute({ from, to, raw, startIndex, obstacles });
}

interface BuildRouteContext {
  from: Vec2;
  to: Vec2;
  raw: readonly Vec2[];
  startIndex: number;
  obstacles: readonly RectObstacle[];
}

function buildRoute({
  from,
  to,
  raw,
  startIndex,
  obstacles,
}: BuildRouteContext): Vec2[] {
  const gridStart = cellCenter(
    startIndex % GRID.cols,
    Math.floor(startIndex / GRID.cols),
  );
  // Keep the raw grid path but drop points the worker is already essentially
  // standing on; the resulting route is simplified with line-of-sight checks
  // from the worker's real position.
  const points: Vec2[] = raw.filter(
    (point, index) =>
      index === 0 || Math.hypot(point.x - from.x, point.z - from.z) > 0.05,
  );
  if (points.length === 0) {
    points.push(gridStart);
  }
  const anchored = segmentClear(from, points[0] as Vec2, obstacles)
    ? [{ x: from.x, z: from.z }, ...points]
    : [gridStart, ...points];
  const simplified = simplify(anchored, obstacles).slice(1);
  const last = simplified[simplified.length - 1];
  if (
    last &&
    Math.hypot(last.x - to.x, last.z - to.z) > 0.01 &&
    inBounds(to) &&
    !blocked(to, obstacles) &&
    segmentClear(last, to, obstacles)
  ) {
    simplified.push({ x: to.x, z: to.z });
  } else if (last && Math.hypot(last.x - to.x, last.z - to.z) <= 0.01) {
    simplified[simplified.length - 1] = { x: to.x, z: to.z };
  }
  return simplified;
}
