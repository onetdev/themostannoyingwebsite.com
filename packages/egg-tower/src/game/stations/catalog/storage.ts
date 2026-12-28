import { getStorageTierCost } from '#/game/derived-stats';
import {
  getBreadStoragePadPosition,
  getEggStoragePadPosition,
  getMilkStoragePadPosition,
  PURCHASE_PAD_RADIUS,
  type PurchaseStation,
} from '#/game/stations/positions';
import type { GameState } from '#/game/types';

export function eggStorageStation(
  state: GameState,
  tier: 1 | 2,
): PurchaseStation | null {
  if (!state.buildings.chickenArea) {
    return null;
  }
  const owned =
    tier === 1 ? state.buildings.eggStorage1 : state.buildings.eggStorage2;
  if (owned) {
    return null;
  }
  const previous = tier === 1 || state.buildings.eggStorage1;
  if (!previous) {
    return null;
  }
  const id = `egg-storage-${tier}`;
  const position = getEggStoragePadPosition(tier);
  return {
    id,
    kind: 'egg-storage',
    x: position.x,
    z: position.z,
    radius: PURCHASE_PAD_RADIUS,
    cost: getStorageTierCost(tier),
    bank: state.purchaseBanks[id] ?? 0,
    locked: false,
  };
}

export function breadStorageStation(
  state: GameState,
  tier: 1 | 2,
): PurchaseStation | null {
  if (!state.buildings.bakery) {
    return null;
  }
  const owned =
    tier === 1 ? state.buildings.breadStorage1 : state.buildings.breadStorage2;
  if (owned) {
    return null;
  }
  if (tier === 2 && !state.buildings.breadStorage1) {
    return null;
  }
  const id = `bread-storage-${tier}`;
  const position = getBreadStoragePadPosition(tier);
  return {
    id,
    kind: 'bread-storage',
    x: position.x,
    z: position.z,
    radius: PURCHASE_PAD_RADIUS,
    cost: getStorageTierCost(tier),
    bank: state.purchaseBanks[id] ?? 0,
    locked: false,
  };
}

export function milkStorageStation(
  state: GameState,
  tier: 1 | 2,
): PurchaseStation | null {
  if (!state.buildings.dairy.built) {
    return null;
  }
  const owned =
    tier === 1 ? state.buildings.milkStorage1 : state.buildings.milkStorage2;
  if (owned) {
    return null;
  }
  if (tier === 2 && !state.buildings.milkStorage1) {
    return null;
  }
  const id = `milk-storage-${tier}`;
  const position = getMilkStoragePadPosition(tier);
  return {
    id,
    kind: 'milk-storage',
    x: position.x,
    z: position.z,
    radius: PURCHASE_PAD_RADIUS,
    cost: getStorageTierCost(tier),
    bank: state.purchaseBanks[id] ?? 0,
    locked: false,
  };
}

export function getStorageStations(state: GameState): PurchaseStation[] {
  return [
    eggStorageStation(state, 1),
    eggStorageStation(state, 2),
    breadStorageStation(state, 1),
    breadStorageStation(state, 2),
    milkStorageStation(state, 1),
    milkStorageStation(state, 2),
  ].filter((station): station is PurchaseStation => station !== null);
}
