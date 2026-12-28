import type { GameState, Vec2 } from '#/game/types';
import { getPurchaseStations } from './catalog';
import type { PurchaseStation } from './positions';

export function isPointInStation(
  point: Vec2,
  station: PurchaseStation,
): boolean {
  if (station.width && station.depth) {
    return (
      Math.abs(point.x - station.x) <= station.width / 2 &&
      Math.abs(point.z - station.z) <= station.depth / 2
    );
  }
  return Math.hypot(point.x - station.x, point.z - station.z) <= station.radius;
}

export function getStationAt(
  state: GameState,
  point: Vec2,
): PurchaseStation | null {
  const stations = getPurchaseStations(state);
  let closest: PurchaseStation | null = null;
  let closestDistance = Number.POSITIVE_INFINITY;
  for (const station of stations) {
    if (station.locked || !isPointInStation(point, station)) {
      continue;
    }
    const distance = Math.hypot(point.x - station.x, point.z - station.z);
    if (distance < closestDistance) {
      closest = station;
      closestDistance = distance;
    }
  }
  return closest;
}
