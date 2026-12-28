import {
  DATA_CENTER_MAX_LEVEL,
  FARM_LAYOUT,
  getDataCenterCost,
} from '#/game/config';
import { areAllLoansPaidOff } from '#/game/economy';
import {
  DATA_CENTER_PAD_RADIUS,
  DATA_CENTER_STATION_ID,
  DATACENTER_BLOCK_STATION_ID,
  getDataCenterPadPosition,
  type PurchaseStation,
} from '#/game/stations/positions';
import type { GameState } from '#/game/types';

export function getDataCenterStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  const unlocked = areAllLoansPaidOff(state);
  if (state.dataCenterLevel < 1) {
    // Block 1 is bought from the plot pad at the datacenter plot centre.
    const base = FARM_LAYOUT.dataCenter;
    stations.push({
      id: DATA_CENTER_STATION_ID,
      kind: 'data-center',
      x: base.x,
      z: base.z,
      radius: DATA_CENTER_PAD_RADIUS,
      cost: getDataCenterCost(1),
      bank: state.purchaseBanks[DATA_CENTER_STATION_ID] ?? 0,
      locked: !unlocked,
    });
  }
  if (
    state.dataCenterLevel >= 1 &&
    state.dataCenterLevel < DATA_CENTER_MAX_LEVEL
  ) {
    const position = getDataCenterPadPosition(state.dataCenterLevel);
    stations.push({
      id: DATACENTER_BLOCK_STATION_ID,
      kind: 'data-center-block',
      x: position.x,
      z: position.z,
      radius: DATA_CENTER_PAD_RADIUS,
      cost: getDataCenterCost(state.dataCenterLevel + 1),
      bank: state.purchaseBanks[DATACENTER_BLOCK_STATION_ID] ?? 0,
      locked: !unlocked,
    });
  }
  return stations;
}
