import { truckConfig, worldConfig } from '#/config';
import type { PickupTruckState, Vec2 } from '#/game/types';
import { tileRectCenter, tileRectToWorld } from './grid';
import { generateIslandLayout, getCustomerAreaRects } from './island-layout';
import { PAVEMENT_ROWS, ROAD_ROWS } from './spatial';
import { FARM_TILE_BOUNDS, TILE_PLACEMENTS } from './tile-map';

/**
 * 4-step pickup-truck maneuver at the gate (1-lane driveway):
 *   1. Approach & slow down: drive west on the main road's north (westbound) lane.
 *   2. Stop past gate: overshoot west of the gate opening and pause briefly.
 *   3. Reverse back through gate: back along a smooth curve to the parking spot,
 *      ending with the cab facing the road south (+Z).
 *   4. Exits & turns left: drive out forward, turn left (east) onto the road and
 *      drive east along it until clear of the island.
 *
 * Pure geometry and stateless scale helpers: no Three.js or renderer imports.
 */

/** Cab facing west (-X) on the approach leg (`rotation.y` convention). */
export const TRUCK_WESTBOUND_FACING = -Math.PI / 2;

const ROAD_START_Z = FARM_TILE_BOUNDS.maxTZ + PAVEMENT_ROWS;
const ROAD_CENTER_Z = ROAD_START_Z + ROAD_ROWS / 2;

/** North lane (matches getCarLaneZ(-1)). */
export const TRUCK_WEST_LANE_Z = ROAD_CENTER_Z - ROAD_ROWS / 4;
/** Eastbound exit lane offset from lane centre so the wide truck clears the south road edge. */
const TRUCK_EXIT_EDGE_INSET = 0.35;
/** Eastbound exit lane Z (south lane centre, inset from the south road edge). */
export const TRUCK_EXIT_LANE_Z =
  ROAD_CENTER_Z + ROAD_ROWS / 4 - TRUCK_EXIT_EDGE_INSET;

/** Inset from the east road end so the whole truck starts on the island. */
const APPROACH_EDGE_INSET = 1.4;
/** Inset from the east road end where the departing truck despawns. */
const EXIT_EDGE_INSET = 0.4;
const CURVE_SAMPLE_STEPS = 64;
const STRAIGHT_SAMPLE_STEPS = 12;

export interface PolylineSample {
  point: Vec2;
  /** Unit direction of motion along the path. */
  tangent: Vec2;
}

export interface RoutePolyline {
  points: readonly Vec2[];
  /** Cumulative arc length at each point (`cumulative[0] === 0`). */
  cumulative: readonly number[];
  totalLength: number;
}

export interface TruckManeuverRoute {
  arrivalPoint: Vec2;
  approachStart: Vec2;
  stopPoint: Vec2;
  approachFacing: number;
  westLaneZ: number;
  exitLaneZ: number;
  reversePolyline: RoutePolyline;
  exitPolyline: RoutePolyline;
  exitPoint: Vec2;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

interface CubicCurve {
  p0: Vec2;
  c1: Vec2;
  c2: Vec2;
  p3: Vec2;
}

function cubicPoint({ p0, c1, c2, p3 }: CubicCurve, t: number): Vec2 {
  const u = 1 - t;
  return {
    x:
      u * u * u * p0.x +
      3 * u * u * t * c1.x +
      3 * u * t * t * c2.x +
      t * t * t * p3.x,
    z:
      u * u * u * p0.z +
      3 * u * u * t * c1.z +
      3 * u * t * t * c2.z +
      t * t * t * p3.z,
  };
}

function sampleCubic(curve: CubicCurve, steps = CURVE_SAMPLE_STEPS): Vec2[] {
  const points: Vec2[] = [];
  for (let index = 0; index <= steps; index += 1) {
    points.push(cubicPoint(curve, index / steps));
  }
  return points;
}

function sampleLine(
  from: Vec2,
  to: Vec2,
  steps = STRAIGHT_SAMPLE_STEPS,
): Vec2[] {
  const points: Vec2[] = [];
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    points.push({
      x: from.x + (to.x - from.x) * t,
      z: from.z + (to.z - from.z) * t,
    });
  }
  return points;
}

function buildPolyline(points: readonly Vec2[]): RoutePolyline {
  const deduped: Vec2[] = [];
  for (const point of points) {
    const previous = deduped[deduped.length - 1];
    if (
      !previous ||
      Math.hypot(point.x - previous.x, point.z - previous.z) > 1e-6
    ) {
      deduped.push(point);
    }
  }
  const cumulative: number[] = [0];
  for (let index = 1; index < deduped.length; index += 1) {
    const prev = deduped[index - 1];
    const next = deduped[index];
    if (!prev || !next) continue;
    cumulative.push(
      (cumulative[index - 1] ?? 0) +
        Math.hypot(next.x - prev.x, next.z - prev.z),
    );
  }
  return {
    points: deduped,
    cumulative,
    totalLength: cumulative[cumulative.length - 1] ?? 0,
  };
}

/** Samples position and unit motion tangent at arc length `distance`. */
export function sampleTruckPolyline(
  polyline: RoutePolyline,
  distance: number,
): PolylineSample {
  const points = polyline.points;
  const lastIndex = points.length - 1;
  const clamped = Math.min(polyline.totalLength, Math.max(0, distance));
  let low = 0;
  let high = Math.max(0, lastIndex - 1);
  while (low < high) {
    const mid = Math.floor((low + high + 1) / 2);
    if ((polyline.cumulative[mid] ?? 0) <= clamped) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  const start = points[low] ?? { x: 0, z: 0 };
  const end = points[Math.min(lastIndex, low + 1)] ?? start;
  const segLength =
    (polyline.cumulative[low + 1] ?? polyline.totalLength) -
    (polyline.cumulative[low] ?? 0);
  const t =
    segLength > 1e-9
      ? (clamped - (polyline.cumulative[low] ?? 0)) / segLength
      : 0;
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const tangentLength = Math.hypot(dx, dz) || 1;
  return {
    point: {
      x: start.x + dx * Math.min(1, Math.max(0, t)),
      z: start.z + dz * Math.min(1, Math.max(0, t)),
    },
    tangent: { x: dx / tangentLength, z: dz / tangentLength },
  };
}

const ROUTE_CACHE_LIMIT = 8;
const routeCache = new Map<number, TruckManeuverRoute>();

/** Drops all cached routes (called on scene teardown / new farm). */
export function clearTruckManeuverRouteCache(): void {
  routeCache.clear();
}

/** Builds (or returns the cached) maneuver route for an island seed. */
export function getTruckManeuverRoute(
  islandSeed: number = worldConfig.defaultIslandSeed,
): TruckManeuverRoute {
  const cached = routeCache.get(islandSeed);
  if (cached) {
    // Refresh LRU position.
    routeCache.delete(islandSeed);
    routeCache.set(islandSeed, cached);
    return cached;
  }
  const layout = generateIslandLayout(islandSeed);
  const roadBounds = tileRectToWorld(getCustomerAreaRects(layout).road);
  const arrivalPoint = tileRectCenter(TILE_PLACEMENTS.truckParked);
  const westLaneZ = TRUCK_WEST_LANE_Z;
  const exitLaneZ = TRUCK_EXIT_LANE_Z;
  const stopPoint: Vec2 = {
    x: arrivalPoint.x - truckConfig.overshootDistance,
    z: westLaneZ,
  };
  const approachStart: Vec2 = {
    x: roadBounds.maxX - APPROACH_EDGE_INSET,
    z: westLaneZ,
  };

  // Reverse curve: leaves the stop point heading east (cab still west), then
  // hooks north into the gate along x = arrivalPoint.x with cab facing +Z.
  const reversePolyline = buildPolyline(
    sampleCubic({
      p0: stopPoint,
      c1: { x: stopPoint.x + 2.5, z: stopPoint.z },
      c2: { x: arrivalPoint.x, z: westLaneZ - 0.1 },
      p3: arrivalPoint,
    }),
  );

  // Exit: straight south clear of the fence strip, then a left-hand turn onto
  // the eastbound road, followed by a straight run to the east road end.
  const turnStart: Vec2 = { x: arrivalPoint.x, z: westLaneZ };
  const mergePoint: Vec2 = { x: arrivalPoint.x + 7.5, z: exitLaneZ };
  const exitPoint: Vec2 = {
    x: roadBounds.maxX - EXIT_EDGE_INSET,
    z: exitLaneZ,
  };
  const exitPolyline = buildPolyline([
    ...sampleLine(arrivalPoint, turnStart),
    ...sampleCubic({
      p0: turnStart,
      c1: { x: turnStart.x, z: turnStart.z + 0.55 },
      c2: { x: mergePoint.x - 3.3, z: exitLaneZ },
      p3: mergePoint,
    }),
    ...sampleLine(mergePoint, exitPoint),
  ]);

  const route: TruckManeuverRoute = {
    arrivalPoint,
    approachStart,
    stopPoint,
    approachFacing: TRUCK_WESTBOUND_FACING,
    westLaneZ,
    exitLaneZ,
    reversePolyline,
    exitPolyline,
    exitPoint,
  };
  routeCache.set(islandSeed, route);
  if (routeCache.size > ROUTE_CACHE_LIMIT) {
    const oldest = routeCache.keys().next().value;
    if (oldest !== undefined) {
      routeCache.delete(oldest);
    }
  }
  return route;
}

/** Stateless edge scale progress for the truck entering/leaving at the east road end. */
export function getTruckManeuverEdgeProgress(
  truck: Pick<PickupTruckState, 'phase' | 'routeLeg' | 'routeDistance' | 'x'>,
  islandSeed: number = worldConfig.defaultIslandSeed,
): number {
  if (truck.phase === 'away') {
    return 0;
  }
  const route = getTruckManeuverRoute(islandSeed);
  const scaleDistance = truckConfig.edgeScaleDistance;
  if (truck.phase === 'arriving' && truck.routeLeg === 'approach') {
    return clamp01((route.approachStart.x - truck.x) / scaleDistance);
  }
  if (truck.phase === 'leaving' && truck.routeLeg === 'exit') {
    return clamp01(
      (route.exitPolyline.totalLength - truck.routeDistance) / scaleDistance,
    );
  }
  return 1;
}
