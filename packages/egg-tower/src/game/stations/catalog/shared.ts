import type {
  PurchaseStation,
  PurchaseStationKind,
} from '#/game/stations/positions';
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
