import {
  getUpgradeCost,
  getUpgradeMaxLevel,
  isUpgradeUnlocked,
  UPGRADE_ORDER,
  upgradeStationId,
} from '../../config';
import type { GameState } from '../../types';
import {
  PURCHASE_PAD_POSITIONS,
  PURCHASE_PAD_RADIUS,
  type PurchaseStation,
} from '../positions';

export function getUpgradeStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  for (const id of UPGRADE_ORDER) {
    const stationId = upgradeStationId(id);
    const position = PURCHASE_PAD_POSITIONS[stationId];
    const level = state.upgrades[id];
    if (!position || level >= getUpgradeMaxLevel(id)) {
      continue;
    }
    if (!isUpgradeUnlocked(id, state)) {
      continue;
    }
    stations.push({
      id: stationId,
      kind: 'upgrade',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: getUpgradeCost(id, level),
      bank: state.purchaseBanks[stationId] ?? 0,
      locked: false,
    });
  }
  return stations;
}
