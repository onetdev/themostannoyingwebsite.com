import { COOP_HOUSE_LOCAL_BOX } from '../../game';
import type { ChickenRoamBounds, ChickenWaypoint } from './chicken-wander';

export interface ChickenObstacleRect {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type CoopYardObstacleId = 'hen-house' | 'ramp' | 'nest-boxes' | 'trough';

/**
 * Coop yard obstacle layout as fractions of the roaming bounds.
 *
 * Coordinates are relative to the yard bounds passed in by `sync.ts`:
 * `u` runs west → east (`minX` → `maxX`), `v` runs north/back → south/front
 * (`minZ` → `maxZ`). The ramp projects from the house hatch, nest boxes sit on
 * its east side, and the water trough sits toward the front-west corner. The
 * hen house itself is taken from the shared `COOP_HOUSE_LOCAL_BOX` so chicken
 * avoidance matches player collision exactly. The fence itself is handled by
 * the inward fence margin, and every obstacle is expanded by the chicken body
 * radius when route-finding and moving.
 */
export const CHICKEN_YARD_OBSTACLE_LAYOUT = {
  ramp: { minU: 0.08, maxU: 0.2, minV: 0.536, maxV: 0.72 },
  nestBoxes: { minU: 0.31, maxU: 0.3947, minV: 0.08, maxV: 0.42 },
  trough: { minU: 0.84, maxU: 0.96, minV: 0.65, maxV: 0.82 },
} as const;

/** Distance kept inside the yard fence bounds. */
export const CHICKEN_FENCE_MARGIN = 0.16;
/** Physical body radius used when validating movement against obstacles. */
export const CHICKEN_BODY_RADIUS = 0.12;
/** Extra clearance used while building the navigation grid. */
export const CHICKEN_NAV_CLEARANCE = 0.2;
/** Navigation grid cell size in world units. */
export const CHICKEN_GRID_STEP = 0.2;
const ROUTE_CLEARANCE = CHICKEN_BODY_RADIUS + 0.02;
const SEGMENT_SAMPLE_STEP = 0.06;
const MAX_CACHED_WORLDS = 6;

type NormalizedBounds = ChickenRoamBounds;

export interface ChickenNavGrid {
  cols: number;
  rows: number;
  minX: number;
  minZ: number;
  step: number;
}

export interface ChickenNavWorld {
  bounds: NormalizedBounds;
  walkable: NormalizedBounds;
  obstacles: readonly ChickenObstacleRect[];
  grid: ChickenNavGrid;
  free: Uint8Array;
  freeCells: number[];
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function normalizeBounds(bounds: ChickenRoamBounds): NormalizedBounds {
  const minX = finiteOr(bounds.minX, 0);
  const maxX = Math.max(minX, finiteOr(bounds.maxX, minX));
  const minZ = finiteOr(bounds.minZ, 0);
  const maxZ = Math.max(minZ, finiteOr(bounds.maxZ, minZ));
  return { minX, maxX, minZ, maxZ };
}

function insetBounds(
  bounds: NormalizedBounds,
  margin: number,
): NormalizedBounds {
  const insetX = Math.min(margin, (bounds.maxX - bounds.minX) / 2);
  const insetZ = Math.min(margin, (bounds.maxZ - bounds.minZ) / 2);
  return {
    minX: bounds.minX + insetX,
    maxX: bounds.maxX - insetX,
    minZ: bounds.minZ + insetZ,
    maxZ: bounds.maxZ - insetZ,
  };
}

interface FractionRect {
  minU: number;
  maxU: number;
  minV: number;
  maxV: number;
}

function fractionRectToWorld(
  bounds: NormalizedBounds,
  id: CoopYardObstacleId,
  rect: FractionRect,
): ChickenObstacleRect {
  const spanX = bounds.maxX - bounds.minX;
  const spanZ = bounds.maxZ - bounds.minZ;
  return {
    id,
    minX: bounds.minX + rect.minU * spanX,
    maxX: bounds.minX + rect.maxU * spanX,
    minZ: bounds.minZ + rect.minV * spanZ,
    maxZ: bounds.minZ + rect.maxV * spanZ,
  };
}

/** Derives the solid coop yard obstacle footprints from the roam bounds. */
export function deriveCoopYardObstacles(
  bounds: ChickenRoamBounds,
): ChickenObstacleRect[] {
  const normalized = normalizeBounds(bounds);
  if (
    normalized.maxX <= normalized.minX ||
    normalized.maxZ <= normalized.minZ
  ) {
    return [];
  }
  const layout = CHICKEN_YARD_OBSTACLE_LAYOUT;
  return [
    // Shared with player collision so chickens and the worker agree on the
    // hen-house footprint (the authored 3×3 `chickenCoop` tile).
    {
      id: 'hen-house',
      minX: COOP_HOUSE_LOCAL_BOX.minX,
      maxX: COOP_HOUSE_LOCAL_BOX.maxX,
      minZ: COOP_HOUSE_LOCAL_BOX.minZ,
      maxZ: COOP_HOUSE_LOCAL_BOX.maxZ,
    },
    fractionRectToWorld(normalized, 'ramp', layout.ramp),
    fractionRectToWorld(normalized, 'nest-boxes', layout.nestBoxes),
    fractionRectToWorld(normalized, 'trough', layout.trough),
  ];
}

export function isPointInObstacles(
  point: ChickenWaypoint,
  obstacles: readonly ChickenObstacleRect[],
  clearance = 0,
): boolean {
  for (const obstacle of obstacles) {
    if (
      point.x > obstacle.minX - clearance &&
      point.x < obstacle.maxX + clearance &&
      point.z > obstacle.minZ - clearance &&
      point.z < obstacle.maxZ + clearance
    ) {
      return true;
    }
  }
  return false;
}

function isPointInBounds(
  bounds: NormalizedBounds,
  point: ChickenWaypoint,
): boolean {
  return (
    point.x >= bounds.minX &&
    point.x <= bounds.maxX &&
    point.z >= bounds.minZ &&
    point.z <= bounds.maxZ
  );
}

function cellIndex(grid: ChickenNavGrid, col: number, row: number): number {
  return row * grid.cols + col;
}

function cellCenter(grid: ChickenNavGrid, index: number): ChickenWaypoint {
  const col = index % grid.cols;
  const row = Math.floor(index / grid.cols);
  return {
    x: grid.minX + col * grid.step,
    z: grid.minZ + row * grid.step,
  };
}

function isCellFree(world: ChickenNavWorld, index: number): boolean {
  return index >= 0 && index < world.free.length && world.free[index] === 1;
}

function buildNavWorld(
  bounds: NormalizedBounds,
  obstacles: readonly ChickenObstacleRect[],
  clearance: number,
): ChickenNavWorld {
  const walkable = insetBounds(bounds, CHICKEN_FENCE_MARGIN);
  const grid: ChickenNavGrid = {
    cols:
      Math.floor((walkable.maxX - walkable.minX) / CHICKEN_GRID_STEP + 1e-9) +
      1,
    rows:
      Math.floor((walkable.maxZ - walkable.minZ) / CHICKEN_GRID_STEP + 1e-9) +
      1,
    minX: walkable.minX,
    minZ: walkable.minZ,
    step: CHICKEN_GRID_STEP,
  };
  const total = Math.max(1, grid.cols * grid.rows);
  const free = new Uint8Array(total);
  const freeCells: number[] = [];
  for (let row = 0; row < grid.rows; row += 1) {
    for (let col = 0; col < grid.cols; col += 1) {
      const index = cellIndex(grid, col, row);
      const center = cellCenter(grid, index);
      if (isPointInObstacles(center, obstacles, clearance)) {
        continue;
      }
      free[index] = 1;
      freeCells.push(index);
    }
  }
  return { bounds, walkable, obstacles, grid, free, freeCells };
}

function buildNavWorldWithFallback(bounds: NormalizedBounds): ChickenNavWorld {
  const obstacles = deriveCoopYardObstacles(bounds);
  const strict = buildNavWorld(bounds, obstacles, CHICKEN_NAV_CLEARANCE);
  if (strict.freeCells.length > 0) {
    return strict;
  }
  const relaxed = buildNavWorld(bounds, obstacles, CHICKEN_BODY_RADIUS);
  if (relaxed.freeCells.length > 0) {
    return relaxed;
  }
  // Degenerate bounds/obstacles: keep one valid cell so the actor still has a
  // finite place to stand instead of producing NaN or an empty grid.
  const world = buildNavWorld(bounds, [], CHICKEN_NAV_CLEARANCE);
  world.free[0] = 1;
  world.freeCells.push(0);
  return world;
}

const navWorldCache = new Map<string, ChickenNavWorld>();

/** Returns a cached immutable navigation world for the given yard bounds. */
export function getChickenNavWorld(bounds: ChickenRoamBounds): ChickenNavWorld {
  const normalized = normalizeBounds(bounds);
  const key = `${normalized.minX}|${normalized.maxX}|${normalized.minZ}|${normalized.maxZ}`;
  const cached = navWorldCache.get(key);
  if (cached) {
    return cached;
  }
  const world = buildNavWorldWithFallback(normalized);
  if (navWorldCache.size >= MAX_CACHED_WORLDS) {
    const oldest = navWorldCache.keys().next().value;
    if (oldest !== undefined) {
      navWorldCache.delete(oldest);
    }
  }
  navWorldCache.set(key, world);
  return world;
}

function isWalkPointSafe(
  world: ChickenNavWorld,
  point: ChickenWaypoint,
): boolean {
  return (
    isPointInBounds(world.walkable, point) &&
    !isPointInObstacles(point, world.obstacles, CHICKEN_BODY_RADIUS)
  );
}

/** True when the point is inside the fenced yard and clear of every obstacle. */
export function isChickenPointSafe(
  world: ChickenNavWorld,
  x: number,
  z: number,
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) {
    return false;
  }
  return isWalkPointSafe(world, { x, z });
}

/** True when an entire straight movement segment is safe to traverse. */
export function isChickenSegmentSafe(
  world: ChickenNavWorld,
  from: ChickenWaypoint,
  to: ChickenWaypoint,
): boolean {
  if (!Number.isFinite(from.x) || !Number.isFinite(from.z)) {
    return false;
  }
  if (!Number.isFinite(to.x) || !Number.isFinite(to.z)) {
    return false;
  }
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const samples = Math.max(1, Math.ceil(distance / SEGMENT_SAMPLE_STEP));
  for (let sample = 1; sample <= samples; sample += 1) {
    const t = sample / samples;
    if (
      !isWalkPointSafe(world, {
        x: from.x + (to.x - from.x) * t,
        z: from.z + (to.z - from.z) * t,
      })
    ) {
      return false;
    }
  }
  return true;
}

function isSegmentClearForRoute(
  world: ChickenNavWorld,
  from: ChickenWaypoint,
  to: ChickenWaypoint,
): boolean {
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const samples = Math.max(1, Math.ceil(distance / SEGMENT_SAMPLE_STEP));
  for (let sample = 0; sample <= samples; sample += 1) {
    const t = sample / samples;
    const point = {
      x: from.x + (to.x - from.x) * t,
      z: from.z + (to.z - from.z) * t,
    };
    if (
      !isPointInBounds(world.walkable, point) ||
      isPointInObstacles(point, world.obstacles, ROUTE_CLEARANCE)
    ) {
      return false;
    }
  }
  return true;
}

function nearestFreeCell(
  world: ChickenNavWorld,
  point: ChickenWaypoint,
): number | null {
  if (world.freeCells.length === 0) {
    return null;
  }
  const px = finiteOr(point.x, 0);
  const pz = finiteOr(point.z, 0);
  let best = world.freeCells[0] ?? null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const index of world.freeCells) {
    const center = cellCenter(world.grid, index);
    const distance =
      (center.x - px) * (center.x - px) + (center.z - pz) * (center.z - pz);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  }
  return best;
}

/** Snaps a point to the nearest free navigation cell center. */
export function snapToChickenFreeCell(
  world: ChickenNavWorld,
  point: ChickenWaypoint,
): ChickenWaypoint {
  const index = nearestFreeCell(world, point) ?? 0;
  return cellCenter(world.grid, index);
}

export interface ChickenSpawn {
  x: number;
  z: number;
}

/** Deterministically spreads chicken spawns across the free yard cells. */
export function pickChickenSpawn(
  world: ChickenNavWorld,
  index: number,
): ChickenSpawn {
  const count = world.freeCells.length;
  if (count === 0) {
    const center = cellCenter(world.grid, 0);
    return { x: center.x, z: center.z };
  }
  const safeIndex = Number.isFinite(index) ? index : 0;
  const spread = (((safeIndex * 0.6180339887498949 + 0.137) % 1) + 1) % 1;
  const slot = Math.min(count - 1, Math.floor(spread * count));
  const cell = world.freeCells[slot] ?? 0;
  const center = cellCenter(world.grid, cell);
  return { x: center.x, z: center.z };
}

const NEIGHBOR_OFFSETS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

interface DiagonalCorner {
  world: ChickenNavWorld;
  col: number;
  row: number;
  offset: readonly [number, number];
}

function isDiagonalCornerOpen({
  world,
  col,
  row,
  offset: [dCol, dRow],
}: DiagonalCorner): boolean {
  if (dCol === 0 || dRow === 0) {
    return true;
  }
  const { grid } = world;
  const sideX = cellIndex(grid, col + dCol, row);
  const sideZ = cellIndex(grid, col, row + dRow);
  // Never cut across the corner of an obstacle diagonally.
  return isCellFree(world, sideX) && isCellFree(world, sideZ);
}

function neighborIndices(world: ChickenNavWorld, index: number): number[] {
  const { grid } = world;
  const col = index % grid.cols;
  const row = Math.floor(index / grid.cols);
  const neighbors: number[] = [];
  for (const [dCol, dRow] of NEIGHBOR_OFFSETS) {
    const nextCol = col + dCol;
    const nextRow = row + dRow;
    if (
      nextCol < 0 ||
      nextRow < 0 ||
      nextCol >= grid.cols ||
      nextRow >= grid.rows
    ) {
      continue;
    }
    const nextIndex = cellIndex(grid, nextCol, nextRow);
    if (!isCellFree(world, nextIndex)) {
      continue;
    }
    if (!isDiagonalCornerOpen({ world, col, row, offset: [dCol, dRow] })) {
      continue;
    }
    neighbors.push(nextIndex);
  }
  return neighbors;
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
    const length = items.length;
    for (;;) {
      const left = parent * 2 + 1;
      const right = left + 1;
      let smallest = parent;
      const smallestNode = items[smallest];
      const leftNode = items[left];
      const rightNode = items[right];
      if (
        left < length &&
        leftNode &&
        smallestNode &&
        leftNode.f < smallestNode.f
      ) {
        smallest = left;
      }
      const nextSmallest = items[smallest];
      if (
        right < length &&
        rightNode &&
        nextSmallest &&
        rightNode.f < nextSmallest.f
      ) {
        smallest = right;
      }
      if (smallest === parent) {
        return;
      }
      const parentNode = items[parent];
      const childNode = items[smallest];
      if (!parentNode || !childNode) {
        return;
      }
      items[parent] = childNode;
      items[smallest] = parentNode;
      parent = smallest;
    }
  }
}

function heuristic(grid: ChickenNavGrid, from: number, to: number): number {
  const fromCol = from % grid.cols;
  const fromRow = Math.floor(from / grid.cols);
  const toCol = to % grid.cols;
  const toRow = Math.floor(to / grid.cols);
  const dx = Math.abs(fromCol - toCol);
  const dz = Math.abs(fromRow - toRow);
  return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
}

function reconstructCellPath(
  cameFrom: Int32Array,
  start: number,
  goal: number,
): number[] {
  const reversed: number[] = [];
  let current = goal;
  let guard = 0;
  while (current !== -1 && guard < cameFrom.length + 1) {
    reversed.push(current);
    if (current === start) {
      break;
    }
    current = cameFrom[current] ?? -1;
    guard += 1;
  }
  if (reversed[reversed.length - 1] !== start) {
    return [];
  }
  reversed.reverse();
  return reversed;
}

interface RelaxContext {
  world: ChickenNavWorld;
  current: number;
  currentG: number;
  gScore: Float64Array;
  cameFrom: Int32Array;
  closed: Uint8Array;
  heap: MinHeap;
  goalIndex: number;
}

function relaxNeighbors(context: RelaxContext): void {
  const {
    world,
    current,
    currentG,
    gScore,
    cameFrom,
    closed,
    heap,
    goalIndex,
  } = context;
  const { grid } = world;
  const currentCol = current % grid.cols;
  const currentRow = Math.floor(current / grid.cols);
  for (const next of neighborIndices(world, current)) {
    if (closed[next] === 1) {
      continue;
    }
    const nextCol = next % grid.cols;
    const nextRow = Math.floor(next / grid.cols);
    const diagonal = nextCol !== currentCol && nextRow !== currentRow;
    const tentative = currentG + (diagonal ? Math.SQRT2 : 1);
    if (tentative + 1e-9 < (gScore[next] ?? Number.POSITIVE_INFINITY)) {
      gScore[next] = tentative;
      cameFrom[next] = current;
      heap.push({
        index: next,
        f: tentative + heuristic(grid, next, goalIndex),
      });
    }
  }
}

function findCellPath(
  world: ChickenNavWorld,
  startIndex: number,
  goalIndex: number,
): number[] | null {
  const { grid } = world;
  const total = world.free.length;
  if (!isCellFree(world, startIndex) || !isCellFree(world, goalIndex)) {
    return null;
  }
  if (startIndex === goalIndex) {
    return [startIndex];
  }
  const gScore = new Float64Array(total);
  gScore.fill(Number.POSITIVE_INFINITY);
  const cameFrom = new Int32Array(total);
  cameFrom.fill(-1);
  const closed = new Uint8Array(total);
  const heap = new MinHeap();
  gScore[startIndex] = 0;
  heap.push({ index: startIndex, f: heuristic(grid, startIndex, goalIndex) });

  while (heap.size > 0) {
    const current = heap.pop();
    if (!current) {
      break;
    }
    if (closed[current.index] === 1) {
      continue;
    }
    if (current.index === goalIndex) {
      return reconstructCellPath(cameFrom, startIndex, goalIndex);
    }
    closed[current.index] = 1;
    const currentG = gScore[current.index] ?? Number.POSITIVE_INFINITY;
    relaxNeighbors({
      world,
      current: current.index,
      currentG,
      gScore,
      cameFrom,
      closed,
      heap,
      goalIndex,
    });
  }
  return null;
}

function collectReachableCells(
  world: ChickenNavWorld,
  startIndex: number,
): number[] {
  if (!isCellFree(world, startIndex)) {
    return [];
  }
  const visited = new Uint8Array(world.free.length);
  const queue: number[] = [startIndex];
  const reachable: number[] = [];
  visited[startIndex] = 1;
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    if (current === undefined) {
      continue;
    }
    reachable.push(current);
    for (const next of neighborIndices(world, current)) {
      if (visited[next] === 1) {
        continue;
      }
      visited[next] = 1;
      queue.push(next);
    }
  }
  return reachable;
}

function simplifyCellPath(
  world: ChickenNavWorld,
  from: ChickenWaypoint,
  cells: readonly number[],
): ChickenWaypoint[] {
  if (cells.length === 0) {
    return [];
  }
  const points = cells.map((cell) => cellCenter(world.grid, cell));
  const route: ChickenWaypoint[] = [];
  let anchor = from;
  let cursor = 0;
  while (cursor < points.length) {
    let farthest = -1;
    for (let index = points.length - 1; index >= cursor; index -= 1) {
      const point = points[index];
      if (point && isSegmentClearForRoute(world, anchor, point)) {
        farthest = index;
        break;
      }
    }
    const chosen = Math.max(farthest, cursor);
    const waypoint = points[chosen];
    if (!waypoint) {
      break;
    }
    route.push(waypoint);
    anchor = waypoint;
    cursor = chosen + 1;
  }
  return route;
}

function hashNumber(value: number, salt: number): number {
  const safe = Number.isFinite(value) ? value : 0;
  let hash = (Math.floor(safe) ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35) >>> 0;
  return (hash ^ (hash >>> 16)) >>> 0;
}

/** Deterministic [0, 1) hash helper used for seeded jitter/dwell timings. */
export function chickenSeededUnit(seed: number, salt: number): number {
  return hashNumber(seed, salt) / 4294967296;
}

function createRandom(seed: number): () => number {
  let state = hashNumber(seed, 17) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function routeSeed(seed: number, serial: number, turnSeed: number): number {
  const base = hashNumber(seed, 3);
  const step = hashNumber(serial, base);
  const turn = hashNumber(
    Math.floor((Number.isFinite(turnSeed) ? turnSeed : 0) * 1000),
    step,
  );
  return (base ^ Math.imul(step, 0x9e3779b1) ^ turn) >>> 0;
}

export interface ChickenRoute {
  path: ChickenWaypoint[];
  targetX: number;
  targetZ: number;
}

export interface PlanChickenRouteOptions {
  world: ChickenNavWorld;
  x: number;
  z: number;
  seed: number;
  serial: number;
  turnSeed: number;
  minTargetDistance: number;
}

/**
 * Picks a reachable target cell in the same connected yard region, routes to
 * it with grid A*, and simplifies the route with clearance-checked lines of
 * sight. Deterministic for a given seed/serial/turnSeed tuple.
 */
export function planChickenRoute(
  options: PlanChickenRouteOptions,
): ChickenRoute | null {
  const { world, x, z, seed, serial, turnSeed, minTargetDistance } = options;
  const startCell = nearestFreeCell(world, { x, z });
  if (startCell === null) {
    return null;
  }
  const reachable = collectReachableCells(world, startCell);
  if (reachable.length <= 1) {
    return null;
  }
  const minDistance = Number.isFinite(minTargetDistance)
    ? Math.max(0, minTargetDistance)
    : 0;
  const candidates = reachable.filter((cell) => {
    const center = cellCenter(world.grid, cell);
    return Math.hypot(center.x - x, center.z - z) >= minDistance;
  });
  const random = createRandom(routeSeed(seed, serial, turnSeed));
  let targetCell: number;
  if (candidates.length > 0) {
    const slot = Math.min(
      candidates.length - 1,
      Math.floor(random() * candidates.length),
    );
    targetCell = candidates[slot] ?? startCell;
  } else {
    // Tiny connected component: walk to the farthest reachable cell instead
    // of picking a near cell and jittering in place.
    targetCell = startCell;
    let bestDistance = -1;
    for (const cell of reachable) {
      const center = cellCenter(world.grid, cell);
      const distance = Math.hypot(center.x - x, center.z - z);
      if (distance > bestDistance + 1e-9) {
        bestDistance = distance;
        targetCell = cell;
      }
    }
  }
  const cells = findCellPath(world, startCell, targetCell);
  if (!cells || cells.length === 0) {
    return null;
  }
  const target = cellCenter(world.grid, targetCell);
  const path = simplifyCellPath(world, { x, z }, cells);
  if (path.length === 0) {
    return null;
  }
  return { path, targetX: target.x, targetZ: target.z };
}

/** Finds a simplified route between two world points inside the yard. */
export function findChickenRoute(
  world: ChickenNavWorld,
  from: ChickenWaypoint,
  to: ChickenWaypoint,
): ChickenWaypoint[] | null {
  const startCell = nearestFreeCell(world, from);
  const goalCell = nearestFreeCell(world, to);
  if (startCell === null || goalCell === null) {
    return null;
  }
  const cells = findCellPath(world, startCell, goalCell);
  if (!cells) {
    return null;
  }
  return simplifyCellPath(world, from, cells);
}
