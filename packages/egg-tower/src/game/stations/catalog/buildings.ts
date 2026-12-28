import { buildingsConfig } from '#/config';
import {
  getDairyCost,
  getDairyPadPosition,
  getSiloCost,
  getSiloPadPosition,
} from '#/game/derived-stats';
import { BARN_WORLD_BOUNDS, FARM_LAYOUT } from '#/game/layout/positions';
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
import { buildingStation } from './shared';

export function getBuildingStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  const buildings = state.buildings;
  if (!buildings.chickenArea) {
    stations.push(
      buildingStation({
        id: CHICKEN_AREA_STATION_ID,
        kind: 'chicken-area',
        position: PURCHASE_PAD_POSITIONS[CHICKEN_AREA_STATION_ID] ??
          FARM_LAYOUT.coops[0] ?? { x: 9, z: 3 },
        radius: PURCHASE_PAD_RADIUS,
        cost: buildingsConfig.prices.chickenArea,
        bank: buildings.chickenBank,
        width: FARM_LAYOUT.chickenArea.tw,
        depth: FARM_LAYOUT.chickenArea.td,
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
    stations.push(
      buildingStation({
        id: BARN_STATION_ID,
        kind: 'barn-plot',
        position:
          PURCHASE_PAD_POSITIONS[BARN_STATION_ID] ?? FARM_LAYOUT.kitchen,
        radius: Math.min(
          (BARN_WORLD_BOUNDS.maxX - BARN_WORLD_BOUNDS.minX) / 2,
          (BARN_WORLD_BOUNDS.maxZ - BARN_WORLD_BOUNDS.minZ) / 2,
        ),
        cost: buildingsConfig.prices.barnPlot,
        bank: buildings.barnBank,
        width: BARN_WORLD_BOUNDS.maxX - BARN_WORLD_BOUNDS.minX,
        depth: BARN_WORLD_BOUNDS.maxZ - BARN_WORLD_BOUNDS.minZ,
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
      buildingStation({
        id: BAKERY_STATION_ID,
        kind: 'bakery',
        position:
          PURCHASE_PAD_POSITIONS[BAKERY_STATION_ID] ?? FARM_LAYOUT.bakery,
        radius: PURCHASE_PAD_RADIUS,
        cost: buildingsConfig.prices.bakery,
        bank: buildings.bakeryBank,
      }),
    );
  }
  if (!buildings.coldCellar) {
    stations.push(
      buildingStation({
        id: COLD_CELLAR_STATION_ID,
        kind: 'cold-cellar',
        position: PURCHASE_PAD_POSITIONS[COLD_CELLAR_STATION_ID] ?? {
          x: FARM_LAYOUT.coldCellar.tx + 0.5,
          z: FARM_LAYOUT.coldCellar.tz + 0.5,
        },
        radius: PURCHASE_PAD_RADIUS,
        cost: buildingsConfig.prices.coldCellar,
        bank: state.purchaseBanks[COLD_CELLAR_STATION_ID] ?? 0,
      }),
    );
  }
  if (!buildings.dairy.built) {
    stations.push(
      buildingStation({
        id: CATTLE_AREA_STATION_ID,
        kind: 'cattle-area',
        position: getDairyPadPosition(),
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
