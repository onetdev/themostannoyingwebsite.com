import { TILE_PATH_RECTS } from '#/game/layout/tile-map';
import { getActiveObstacles, type RectObstacle } from '#/game/sim/collision';
import type { GameState, Vec2 } from '#/game/types';
import {
  type CellPermissions,
  getBasePermissions,
  type SurfaceMap,
  type SurfaceType,
  surfaceAt,
} from '#/game/world';

/**
 * Unified navigation grid for the whole farm.
 *
 * One 1×1-cell permission grid (walk / drive / swim / blocked) derived from
 * the authored surface map plus the live collider list. Every actor family —
 * the player, employees, the cat, chickens (coop yard subgrid), ducks/fish
 * (water domain) and the pickup truck conflict check — plans routes through
 * the generic A* here, so picking, movement and the REDPILL overlay all agree.
 */

export interface NavGrid {
  map: SurfaceMap;
  /** Cell permission table, row-major over `bounds` (width × height). */
  permissions: Uint8Array;
  /** Live collider footprints the grid was built from. */
  obstacles: RectObstacle[];
  minTX: number;
  maxTX: number;
  minTZ: number;
  maxTZ: number;
  cols: number;
  rows: number;
}

export const NAV_WALK = 1;
export const NAV_DRIVE = 2;
export const NAV_SWIM = 4;

/** Builds the per-cell permission grid from surface + live colliders. */
export function buildNavGrid(map: SurfaceMap, state: GameState): NavGrid {
  const bounds = map.bounds;
  const cols = bounds.maxTX - bounds.minTX;
  const rows = bounds.maxTZ - bounds.minTZ;
  const permissions = new Uint8Array(cols * rows);
  const obstacles = getActiveObstacles(
    state.coops,
    state.dataCenterLevel,
    state.buildings,
    state.truck,
    state.lamps,
  );
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const tx = bounds.minTX + col;
      const tz = bounds.minTZ + row;
      permissions[row * cols + col] = cellPermissionBits(
        map,
        obstacles,
        tx,
        tz,
      );
    }
  }
  return {
    map,
    permissions,
    obstacles,
    minTX: bounds.minTX,
    maxTX: bounds.maxTX,
    minTZ: bounds.minTZ,
    maxTZ: bounds.maxTZ,
    cols,
    rows,
  };
}

function cellPermissionBits(
  map: SurfaceMap,
  obstacles: readonly RectObstacle[],
  tx: number,
  tz: number,
): number {
  const base = getBasePermissions(map, tx, tz);
  if (base.blocked && !base.drive && !base.swim) {
    return 0;
  }
  let bits = 0;
  if (base.drive) {
    bits |= NAV_DRIVE;
  }
  if (base.swim) {
    bits |= NAV_SWIM;
  }
  if (base.walk) {
    // A cell is walkable only while its centre clears every live collider.
    const centreX = tx + 0.5;
    const centreZ = tz + 0.5;
    const blocked = obstacles.some(
      (box) =>
        centreX >= box.minX &&
        centreX <= box.maxX &&
        centreZ >= box.minZ &&
        centreZ <= box.maxZ,
    );
    if (!blocked) {
      bits |= NAV_WALK;
    }
  }
  return bits;
}

/** Cell permission flags at a coordinate (0 outside the grid). */
export function permissionsAt(grid: NavGrid, tx: number, tz: number): number {
  if (
    tx < grid.minTX ||
    tz < grid.minTZ ||
    tx >= grid.maxTX ||
    tz >= grid.maxTZ
  ) {
    return 0;
  }
  return (
    grid.permissions[(tz - grid.minTZ) * grid.cols + (tx - grid.minTX)] ?? 0
  );
}

export function cellPermissions(
  grid: NavGrid,
  tx: number,
  tz: number,
): CellPermissions {
  const bits = permissionsAt(grid, tx, tz);
  const surface = surfaceAt(grid.map, tx, tz);
  return {
    walk: (bits & NAV_WALK) !== 0,
    drive: (bits & NAV_DRIVE) !== 0,
    swim: (bits & NAV_SWIM) !== 0,
    blocked: bits === 0 && surface !== null,
  };
}

const NEIGHBORS_8: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

interface Cell {
  tx: number;
  tz: number;
}

function worldToGridCell(point: Vec2): Cell {
  return { tx: Math.floor(point.x), tz: Math.floor(point.z) };
}

function cellCentre(cell: Cell): Vec2 {
  return { x: cell.tx + 0.5, z: cell.tz + 0.5 };
}

/** Finds the nearest cell matching `mask` within `radius` cells (BFS). */
export function nearestMatchingCell(
  grid: NavGrid,
  cell: Cell,
  mask: number,
  radius = 4,
): Cell | null {
  if ((permissionsAt(grid, cell.tx, cell.tz) & mask) === mask) {
    return cell;
  }
  let frontier: Cell[] = [cell];
  const seen = new Set<string>([`${cell.tx},${cell.tz}`]);
  for (let depth = 1; depth <= radius; depth += 1) {
    const next: Cell[] = [];
    for (const current of frontier) {
      for (const [dx, dz] of NEIGHBORS_8) {
        const nx = current.tx + dx;
        const nz = current.tz + dz;
        const key = `${nx},${nz}`;
        if (seen.has(key)) {
          continue;
        }
        seen.add(key);
        if ((permissionsAt(grid, nx, nz) & mask) === mask) {
          return { tx: nx, tz: nz };
        }
        next.push({ tx: nx, tz: nz });
      }
    }
    frontier = next;
  }
  return null;
}

/** Nearest walkable cell to a world point (used by click-to-move). */
export function nearestWalkable(
  grid: NavGrid,
  point: Vec2,
  radius = 4,
): Cell | null {
  return nearestMatchingCell(grid, worldToGridCell(point), NAV_WALK, radius);
}

class MinHeap {
  private readonly items: { index: number; f: number }[] = [];
  get size() {
    return this.items.length;
  }
  push(node: { index: number; f: number }) {
    const items = this.items;
    items.push(node);
    let child = items.length - 1;
    while (child > 0) {
      const parent = (child - 1) >> 1;
      const p = items[parent];
      const c = items[child];
      if (!p || !c || p.f <= c.f) break;
      items[parent] = c;
      items[child] = p;
      child = parent;
    }
  }
  pop() {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (!top || !last || items.length === 0) {
      return top;
    }
    items[0] = last;
    this.siftDown(0);
    return top;
  }

  private siftDown(start: number): void {
    const items = this.items;
    let parent = start;
    for (;;) {
      const left = parent * 2 + 1;
      const right = left + 1;
      const smallest = this.smallestChild(parent, left, right);
      if (smallest === parent) {
        return;
      }
      const a = items[parent];
      const b = items[smallest];
      if (!a || !b) {
        return;
      }
      items[parent] = b;
      items[smallest] = a;
      parent = smallest;
    }
  }

  private smallestChild(parent: number, left: number, right: number): number {
    const items = this.items;
    const at = (index: number) => items[index]?.f ?? Infinity;
    let smallest = parent;
    if (at(left) < at(smallest)) {
      smallest = left;
    }
    if (at(right) < at(smallest)) {
      smallest = right;
    }
    return smallest;
  }
}

function indexOf(grid: NavGrid, tx: number, tz: number): number {
  return (tz - grid.minTZ) * grid.cols + (tx - grid.minTX);
}

function inGrid(grid: NavGrid, tx: number, tz: number): boolean {
  return (
    tx >= grid.minTX && tz >= grid.minTZ && tx < grid.maxTX && tz < grid.maxTZ
  );
}

export interface PathOptions {
  /** Actor permission mask the route cells must satisfy (default walk). */
  mask?: number;
  /** Hard cap on expanded nodes (defensive for pathological inputs). */
  maxExpansions?: number;
  /** Body radius: route stays clear of colliders by this much (default 0). */
  clearance?: number;
}

export interface PlanPathResult {
  /** Simplified waypoints from `from`'s cell to `to`'s cell (cell centres). */
  path: Vec2[];
  /** The resolved goal cell (or the nearest matching cell). */
  goal: Cell;
  /** Resolution in cells: 0 = exact target cell reachable. */
  goalResolution: 'exact' | 'nearest' | 'unreachable';
}

function blockedForClearance(
  obstacles: readonly RectObstacle[],
  clearance: number,
  tx: number,
  tz: number,
): boolean {
  return pointBlockedAt(obstacles, clearance, {
    x: tx + 0.5,
    z: tz + 0.5,
  });
}

function pointBlockedAt(
  obstacles: readonly RectObstacle[],
  clearance: number,
  point: Vec2,
): boolean {
  if (clearance <= 0) {
    return false;
  }
  return obstacles.some(
    (box) =>
      point.x > box.minX - clearance &&
      point.x < box.maxX + clearance &&
      point.z > box.minZ - clearance &&
      point.z < box.maxZ + clearance,
  );
}

interface SearchContext {
  grid: NavGrid;
  mask: number;
  clearance: number;
  goalCell: Cell;
  canStand: (tx: number, tz: number) => boolean;
}

function heuristicTo(grid: NavGrid, goal: Cell, index: number): number {
  const tx = grid.minTX + (index % grid.cols);
  const tz = grid.minTZ + Math.floor(index / grid.cols);
  const dx = Math.abs(tx - goal.tx);
  const dz = Math.abs(tz - goal.tz);
  return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
}

interface SearchState {
  context: SearchContext;
  gScore: Float64Array;
  cameFrom: Int32Array;
  closed: Uint8Array;
  heap: MinHeap;
}

function cornerOpen(
  context: SearchContext,
  cell: { tx: number; tz: number },
  delta: readonly [number, number],
): boolean {
  return (
    context.canStand(cell.tx + delta[0], cell.tz) &&
    context.canStand(cell.tx, cell.tz + delta[1])
  );
}

function relaxNeighbors(
  state: SearchState,
  current: number,
  currentG: number,
): void {
  const { context, gScore, cameFrom, closed, heap } = state;
  const { grid, goalCell, canStand } = context;
  const cell = {
    tx: grid.minTX + (current % grid.cols),
    tz: grid.minTZ + Math.floor(current / grid.cols),
  };
  for (const delta of NEIGHBORS_8) {
    const nx = cell.tx + delta[0];
    const nz = cell.tz + delta[1];
    if (!inGrid(grid, nx, nz) || !canStand(nx, nz)) {
      continue;
    }
    const isDiagonal = delta[0] !== 0 && delta[1] !== 0;
    if (isDiagonal && !cornerOpen(context, cell, delta)) {
      continue;
    }
    const next = indexOf(grid, nx, nz);
    if (closed[next]) {
      continue;
    }
    const tentative = currentG + (isDiagonal ? Math.SQRT2 : 1);
    if (tentative + 1e-9 >= (gScore[next] ?? Infinity)) {
      continue;
    }
    gScore[next] = tentative;
    cameFrom[next] = current;
    heap.push({
      index: next,
      f: tentative + heuristicTo(grid, goalCell, next),
    });
  }
}

function searchPath(
  state: SearchState,
  startIndex: number,
  goalIndex: number,
  maxExpansions: number,
): number[] | null {
  const { context, gScore, cameFrom, closed, heap } = state;
  const { grid, goalCell } = context;
  gScore[startIndex] = 0;
  heap.push({ index: startIndex, f: heuristicTo(grid, goalCell, startIndex) });
  let expansions = 0;
  while (heap.size > 0 && expansions < maxExpansions) {
    const current = heap.pop();
    if (!current || closed[current.index]) {
      continue;
    }
    if (current.index === goalIndex) {
      break;
    }
    closed[current.index] = 1;
    expansions += 1;
    relaxNeighbors(state, current.index, gScore[current.index] ?? Infinity);
  }
  if (cameFrom[goalIndex] === -1 && startIndex !== goalIndex) {
    return null;
  }
  const cells: number[] = [];
  let cursor = goalIndex;
  while (cursor !== -1) {
    cells.push(cursor);
    if (cursor === startIndex) {
      break;
    }
    cursor = cameFrom[cursor] ?? -1;
  }
  cells.reverse();
  return cells;
}

/**
 * Plans a route between two world points using 8-way A* with diagonal
 * corner-cutting prevention. Returns null if either endpoint has no reachable
 * matching cell.
 */
export function planPath(
  grid: NavGrid,
  from: Vec2,
  to: Vec2,
  options: PathOptions = {},
): PlanPathResult | null {
  const mask = options.mask ?? NAV_WALK;
  const maxExpansions = options.maxExpansions ?? grid.cols * grid.rows;
  const startCell = nearestMatchingCell(grid, worldToGridCell(from), mask, 6);
  if (!startCell) {
    return null;
  }
  const requestedGoal = worldToGridCell(to);
  const exact =
    (permissionsAt(grid, requestedGoal.tx, requestedGoal.tz) & mask) === mask;
  const goalCell = exact
    ? requestedGoal
    : nearestMatchingCell(grid, requestedGoal, mask, 6);
  if (!goalCell) {
    return null;
  }
  const clearance = options.clearance ?? 0;
  const canStand = (tx: number, tz: number) =>
    (permissionsAt(grid, tx, tz) & mask) === mask &&
    !blockedForClearance(grid.obstacles, clearance, tx, tz);
  if (
    !canStand(startCell.tx, startCell.tz) ||
    !canStand(goalCell.tx, goalCell.tz)
  ) {
    // Fall back to centre-cell walkability when the actor is standing right
    // next to a collider (typical at doorsteps/pads).
    return planPath(grid, from, to, { ...options, clearance: 0 });
  }
  const startIndex = indexOf(grid, startCell.tx, startCell.tz);
  const goalIndex = indexOf(grid, goalCell.tx, goalCell.tz);
  const context: SearchContext = {
    grid,
    mask,
    clearance,
    goalCell,
    canStand,
  };
  const total = grid.cols * grid.rows;
  const state: SearchState = {
    context,
    gScore: new Float64Array(total).fill(Infinity),
    cameFrom: new Int32Array(total).fill(-1),
    closed: new Uint8Array(total),
    heap: new MinHeap(),
  };
  const found = searchPath(state, startIndex, goalIndex, maxExpansions);
  if (!found) {
    return { path: [], goal: goalCell, goalResolution: 'unreachable' };
  }
  const cells = found.map((index) => ({
    tx: grid.minTX + (index % grid.cols),
    tz: grid.minTZ + Math.floor(index / grid.cols),
  }));
  return {
    path: simplifyPath({
      grid,
      mask,
      clearance,
      raw: cells.map(cellCentre),
      from,
      to: exact ? to : cellCentre(goalCell),
    }),
    goal: goalCell,
    goalResolution: exact ? 'exact' : 'nearest',
  };
}

export interface SegmentQuery {
  grid: NavGrid;
  mask: number;
  from: Vec2;
  to: Vec2;
  clearance?: number;
}

/** True when a straight segment stays on matching cells (sampled LOS). */
export function segmentClear({
  grid,
  mask,
  from,
  to,
  clearance = 0,
}: SegmentQuery): boolean {
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const steps = Math.max(1, Math.ceil(distance / 0.1));
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    const point = {
      x: from.x + (to.x - from.x) * t,
      z: from.z + (to.z - from.z) * t,
    };
    const cell = worldToGridCell(point);
    if ((permissionsAt(grid, cell.tx, cell.tz) & mask) !== mask) {
      return false;
    }
    if (pointBlockedAt(grid.obstacles, clearance, point)) {
      return false;
    }
  }
  return true;
}

interface SimplifyInput {
  grid: NavGrid;
  mask: number;
  clearance: number;
  raw: readonly Vec2[];
  from: Vec2;
  to: Vec2;
}

/** Drops intermediate waypoints whose straight line-of-sight is clear. */
function simplifyPath({
  grid,
  mask,
  clearance,
  raw,
  from,
  to,
}: SimplifyInput): Vec2[] {
  if (raw.length === 0) {
    return [];
  }
  const clear = (a: Vec2, b: Vec2) =>
    segmentClear({ grid, mask, from: a, to: b, clearance });
  // Anchor from the actor's true position when it has clear sight to the
  // first waypoint, then greedily jump to the farthest visible waypoint.
  const anchorStart = clear(from, raw[0] as Vec2) ? from : (raw[0] as Vec2);
  const points = [...raw];
  const result: Vec2[] = [];
  let anchor = anchorStart;
  let cursor = 0;
  while (cursor < points.length) {
    let farthest = cursor;
    for (let index = points.length - 1; index >= cursor; index -= 1) {
      const candidate = points[index];
      if (candidate && clear(anchor, candidate)) {
        farthest = index;
        break;
      }
    }
    const waypoint = points[farthest];
    if (!waypoint) {
      break;
    }
    result.push(waypoint);
    anchor = waypoint;
    cursor = farthest + 1;
  }
  // If the final target is reachable from the last waypoint, end exactly there.
  const last = result[result.length - 1];
  if (last && (last.x !== to.x || last.z !== to.z) && clear(last, to)) {
    result.push({ x: to.x, z: to.z });
  }
  return result;
}

/**
 * Resolves a dynamic vehicle/entity conflict on the grid: if the vehicle's
 * next cell is occupied, the vehicle yields (pause) briefly; if an entity is
 * inside a cell the vehicle occupies, the entity is pushed to the nearest
 * adjacent free walkable cell so it can never be trapped.
 */
export interface VehicleConflictInput {
  vehicleCell: Cell;
  /** Cells the vehicle is about to move into. */
  nextCells: readonly Cell[];
  entities: readonly { id: string; tx: number; tz: number }[];
}

export interface VehicleConflictResult {
  /** True when the vehicle should pause this tick (yield). */
  vehicleYields: boolean;
  /** Entities that should be moved to `to`. */
  moves: { id: string; to: Cell }[];
}

export function resolveVehicleConflict(
  grid: NavGrid,
  { vehicleCell, nextCells, entities }: VehicleConflictInput,
): VehicleConflictResult {
  const occupied = new Set(entities.map((e) => `${e.tx},${e.tz}`));
  const vehicleYields = nextCells.some((cell) =>
    occupied.has(`${cell.tx},${cell.tz}`),
  );
  // Any entity standing on the vehicle's occupied/current cells is pushed out.
  const vehicleCells = new Set([
    `${vehicleCell.tx},${vehicleCell.tz}`,
    ...nextCells.map((cell) => `${cell.tx},${cell.tz}`),
  ]);
  const moves: { id: string; to: Cell }[] = [];
  for (const entity of entities) {
    if (!vehicleCells.has(`${entity.tx},${entity.tz}`)) {
      continue;
    }
    const free = nearestMatchingCell(
      grid,
      { tx: entity.tx, tz: entity.tz },
      NAV_WALK,
      3,
    );
    if (free && !vehicleCells.has(`${free.tx},${free.tz}`)) {
      moves.push({ id: entity.id, to: free });
    }
  }
  return { vehicleYields, moves };
}

/** World-space centre of a cell. */
export function cellToWorld(cell: Cell): Vec2 {
  return { x: cell.tx + 0.5, z: cell.tz + 0.5 };
}

/** True when a cell is part of the authored dirt path surface. */
export function isDirtCell(tx: number, tz: number): boolean {
  return TILE_PATH_RECTS.some(
    (rect) =>
      tx >= rect.tx &&
      tx < rect.tx + rect.tw &&
      tz >= rect.tz &&
      tz < rect.tz + rect.td,
  );
}

export { getBasePermissions, type SurfaceType };
