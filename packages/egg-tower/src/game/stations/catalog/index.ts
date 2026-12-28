import type { PurchaseStation } from '#/game/stations/positions';
import type { GameState } from '#/game/types';
import { getAutomationStations } from './automation';
import { getBuildingStations } from './buildings';
import {
  getCowStation,
  getLampStations,
  getMarketingStation,
  getOneTimeStations,
  getRequestTruckStation,
} from './campus';
import { getCoopStations } from './coop';
import { getDataCenterStations } from './datacenter';
import { getStorageStations } from './storage';
import { getUpgradeStations } from './upgrades';

export { getAutomationStations } from './automation';
export { getBarnBranchStations, getBuildingStations } from './buildings';
export {
  getCowStation,
  getLampStations,
  getMarketingStation,
  getOneTimeStations,
  getRequestTruckStation,
} from './campus';
export { getCoopStations } from './coop';
export { getDataCenterStations } from './datacenter';
export { type BuildingStationOptions, buildingStation } from './shared';
export {
  breadStorageStation,
  eggStorageStation,
  getStorageStations,
  milkStorageStation,
} from './storage';
export { getUpgradeStations } from './upgrades';

export function getPurchaseStations(state: GameState): PurchaseStation[] {
  return [
    ...getBuildingStations(state),
    ...getMarketingStation(state),
    ...getLampStations(state),
    ...getCowStation(state),
    ...getOneTimeStations(state),
    ...getRequestTruckStation(state),
    ...getUpgradeStations(state),
    ...getCoopStations(state),
    ...getStorageStations(state),
    ...getAutomationStations(state),
    ...getDataCenterStations(state),
  ];
}
