import { buildingsConfig } from '#/config';
import {
  getDairyCost,
  getSiloCost,
  getSiloPadPosition,
} from '#/game/derived-stats';
import {
  BAKERY_STATION_ID,
  BARN_STATION_ID,
  CATTLE_AREA_STATION_ID,
  CHICKEN_AREA_STATION_ID,
  COLD_CELLAR_STATION_ID,
  PURCHASE_PAD_POSITIONS,
  PURCHASE_PAD_RADIUS,
  type PurchaseStation,
  padPosition,
  SCYTHE_STATION_ID,
} from '#/game/stations/positions';
import type { GameState } from '#/game/types';
import {
  buildingStation,
  plotStation,
  requireStationFootprint,
} from './shared';

export function getBuildingStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  const buildings = state.buildings;
  if (!buildings.chickenArea) {
    stations.push(
      plotStation({
        id: CHICKEN_AREA_STATION_ID,
        kind: 'chicken-area',
        radius: PURCHASE_PAD_RADIUS,
        cost: buildingsConfig.prices.chickenArea,
        bank: buildings.chickenBank,
      }),
    );
  }
  // Scythe and silo upgrades are offered from the very start: the silo is
  // pre-built at level 1 and the scythe unlocks the wheat loop immediately.
  if (!buildings.scythe) {
    stations.push(
      buildingStation({
        id: SCYTHE_STATION_ID,
        kind: 'scythe',
        position:
          PURCHASE_PAD_POSITIONS[SCYTHE_STATION_ID] ??
          padPosition(SCYTHE_STATION_ID),
        radius: PURCHASE_PAD_RADIUS,
        cost: buildingsConfig.prices.scythe,
        bank: state.purchaseBanks[SCYTHE_STATION_ID] ?? 0,
      }),
    );
  }
  if (!buildings.silo.built) {
    stations.push(
      buildingStation({
        id: 'silo',
        kind: 'silo',
        position: getSiloPadPosition(),
        radius: PURCHASE_PAD_RADIUS,
        cost: getSiloCost(1),
        bank: buildings.silo.bank,
      }),
    );
  } else if (buildings.silo.level < buildingsConfig.silo.maxLevel) {
    stations.push(
      buildingStation({
        id: 'silo',
        kind: 'silo',
        position: getSiloPadPosition(),
        radius: PURCHASE_PAD_RADIUS,
        cost: getSiloCost(buildings.silo.level),
        bank: buildings.silo.bank,
      }),
    );
  }
  if (!buildings.barnBuilt) {
    const footprint = requireStationFootprint('barn-plot');
    stations.push(
      plotStation({
        id: BARN_STATION_ID,
        kind: 'barn-plot',
        radius: Math.min(footprint.width / 2, footprint.depth / 2),
        cost: buildingsConfig.prices.barnPlot,
        bank: buildings.barnBank,
      }),
    );
    // The rest of the barn branch stays locked until the barn exists.
    return stations;
  }
  stations.push(...getBarnBranchStations(state));
  return stations;
}

export function getBarnBranchStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  const buildings = state.buildings;
  if (!buildings.bakery) {
    stations.push(
      plotStation({
        id: BAKERY_STATION_ID,
        kind: 'bakery',
        radius: PURCHASE_PAD_RADIUS,
        cost: buildingsConfig.prices.bakery,
        bank: buildings.bakeryBank,
      }),
    );
  }
  if (!buildings.coldCellar) {
    stations.push(
      plotStation({
        id: COLD_CELLAR_STATION_ID,
        kind: 'cold-cellar',
        radius: PURCHASE_PAD_RADIUS,
        cost: buildingsConfig.prices.coldCellar,
        bank: state.purchaseBanks[COLD_CELLAR_STATION_ID] ?? 0,
      }),
    );
  }
  if (!buildings.dairy.built) {
    stations.push(
      plotStation({
        id: CATTLE_AREA_STATION_ID,
        kind: 'cattle-area',
        radius: PURCHASE_PAD_RADIUS,
        cost: getDairyCost(0),
        bank: buildings.dairy.bank,
      }),
    );
  }
  // buildingsConfig.dairy.maxLevel tiers stay in the state for cattle-area GLB models.
  void buildingsConfig.dairy.maxLevel;
  return stations;
}
