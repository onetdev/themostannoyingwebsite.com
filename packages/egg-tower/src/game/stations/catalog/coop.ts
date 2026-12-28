import { buildingsConfig } from '#/config';
import { getHenCapacity } from '#/game/derived-stats';
import {
  ADD_HEN_STATION_ID,
  COOP_PAD_RADIUS,
  getCoopPadPosition,
  type PurchaseStation,
} from '#/game/stations/positions';
import type { GameState } from '#/game/types';

export function getCoopStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  const coop = state.coops[0];
  if (!coop?.unlocked) {
    return stations;
  }
  const coopLevel = state.upgrades.coop;
  if (coop.hens < getHenCapacity(coopLevel)) {
    const position = getCoopPadPosition(coop, 'hen');
    stations.push({
      id: ADD_HEN_STATION_ID,
      kind: 'coop-hen',
      x: position.x,
      z: position.z,
      radius: COOP_PAD_RADIUS,
      cost: buildingsConfig.prices.hen,
      bank: state.purchaseBanks[ADD_HEN_STATION_ID] ?? 0,
      locked: false,
    });
  }
  return stations;
}
