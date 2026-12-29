import type {
  PurchaseStation,
  PurchaseStationKind,
  StationFootprint,
} from '#/game/stations/positions';
import { getStationFootprint } from '#/game/stations/positions';
import type { Vec2 } from '#/game/types';

export interface BuildingStationOptions {
  id: string;
  kind: PurchaseStationKind;
  position: Vec2;
  radius: number;
  cost: number;
  bank: number;
  locked?: boolean;
  width?: number;
  depth?: number;
}

export function buildingStation(
  options: BuildingStationOptions,
): PurchaseStation {
  const { id, kind, position, radius, cost, bank, locked, width, depth } =
    options;
  return {
    id,
    kind,
    x: position.x,
    z: position.z,
    radius,
    cost,
    bank,
    locked: locked ?? false,
    ...(width !== undefined ? { width } : {}),
    ...(depth !== undefined ? { depth } : {}),
  };
}

/**
 * Footprint for a station kind that is guaranteed to be a building plot.
 * Throws when the kind has no footprint, mirroring `padPosition`'s missing
 * pad tile guard.
 */
export function requireStationFootprint(
  kind: PurchaseStationKind,
): StationFootprint {
  const footprint = getStationFootprint(kind);
  if (!footprint) {
    throw new Error(`missing station footprint for kind ${kind}`);
  }
  return footprint;
}

export interface PlotStationOptions {
  id: string;
  kind: PurchaseStationKind;
  radius: number;
  cost: number;
  bank: number;
}

/** Builds a purchase station anchored to its building-plot footprint. */
export function plotStation(options: PlotStationOptions): PurchaseStation {
  const footprint = requireStationFootprint(options.kind);
  return buildingStation({
    ...options,
    position: footprint,
    width: footprint.width,
    depth: footprint.depth,
  });
}
