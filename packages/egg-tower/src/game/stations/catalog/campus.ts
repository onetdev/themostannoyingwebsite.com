import { buildingsConfig, economyConfig } from '#/config';
import { LAMP_POSTS } from '#/game/progression';
import {
  COW_STATION_ID,
  DOG_HOUSE_STATION_ID,
  DOG_STATION_ID,
  DUCK_STATION_ID,
  FISH_STATION_ID,
  getCowPadPosition,
  getLampPadPosition,
  getMarketingPadPosition,
  lampStationId,
  MARKETING_STATION_ID,
  PIER_PAD_RADIUS,
  PIER_STATION_ID,
  PURCHASE_PAD_POSITIONS,
  PURCHASE_PAD_RADIUS,
  type PurchaseStation,
  REQUEST_TRUCK_STATION_ID,
  WELL_STATION_ID,
} from '#/game/stations/positions';
import type { GameState } from '#/game/types';
import { buildingStation, plotStation } from './shared';

export function getMarketingStation(state: GameState): PurchaseStation[] {
  if (state.marketingRemaining > 0) {
    return [];
  }
  const position = getMarketingPadPosition();
  return [
    {
      id: MARKETING_STATION_ID,
      kind: 'marketing',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: economyConfig.marketing.cost,
      bank: state.purchaseBanks[MARKETING_STATION_ID] ?? 0,
      locked: false,
    },
  ];
}

export function getLampStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  LAMP_POSTS.forEach((_post, index) => {
    if (state.lamps[index]) {
      return;
    }
    const id = lampStationId(index);
    const position = getLampPadPosition(index);
    stations.push({
      id,
      kind: 'lamp',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: buildingsConfig.prices.lamp,
      bank: state.purchaseBanks[id] ?? 0,
      locked: false,
    });
  });
  return stations;
}

export function getCowStation(state: GameState): PurchaseStation[] {
  const dairy = state.buildings.dairy;
  if (!dairy.built || dairy.cows >= buildingsConfig.dairy.maxCows) {
    return [];
  }
  const position = getCowPadPosition();
  return [
    {
      id: COW_STATION_ID,
      kind: 'cow',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: buildingsConfig.prices.cow,
      bank: state.purchaseBanks[COW_STATION_ID] ?? 0,
      locked: false,
    },
  ];
}

export function getOneTimeStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  const buildings = state.buildings;
  if (!buildings.wellBuilt) {
    stations.push(
      plotStation({
        id: WELL_STATION_ID,
        kind: 'well',
        radius: PURCHASE_PAD_RADIUS,
        cost: buildingsConfig.prices.well,
        bank: state.purchaseBanks[WELL_STATION_ID] ?? 0,
      }),
    );
  }
  if (!buildings.dogHouseBuilt) {
    stations.push(
      plotStation({
        id: DOG_HOUSE_STATION_ID,
        kind: 'dog-house',
        radius: PURCHASE_PAD_RADIUS,
        cost: buildingsConfig.prices.dogHouse,
        bank: state.purchaseBanks[DOG_HOUSE_STATION_ID] ?? 0,
      }),
    );
  }
  if (buildings.dogHouseBuilt && !buildings.dogBought) {
    const position = PURCHASE_PAD_POSITIONS[DOG_STATION_ID];
    if (position) {
      stations.push(
        buildingStation({
          id: DOG_STATION_ID,
          kind: 'dog',
          position,
          radius: PURCHASE_PAD_RADIUS,
          cost: buildingsConfig.prices.dog,
          bank: state.purchaseBanks[DOG_STATION_ID] ?? 0,
        }),
      );
    }
  }
  if (!buildings.pierBuilt) {
    stations.push(
      plotStation({
        id: PIER_STATION_ID,
        kind: 'pier',
        radius: PIER_PAD_RADIUS,
        cost: buildingsConfig.prices.pier,
        bank: state.purchaseBanks[PIER_STATION_ID] ?? 0,
      }),
    );
  }
  if (!buildings.pondDuck) {
    stations.push(
      buildingStation({
        id: DUCK_STATION_ID,
        kind: 'duck',
        position: PURCHASE_PAD_POSITIONS[DUCK_STATION_ID] ?? {
          x: 0,
          z: 0,
        },
        radius: PURCHASE_PAD_RADIUS,
        cost: buildingsConfig.prices.duck,
        bank: state.purchaseBanks[DUCK_STATION_ID] ?? 0,
      }),
    );
  }
  if (!buildings.pondFish) {
    stations.push(
      buildingStation({
        id: FISH_STATION_ID,
        kind: 'fish',
        position: PURCHASE_PAD_POSITIONS[FISH_STATION_ID] ?? {
          x: 0,
          z: 0,
        },
        radius: PURCHASE_PAD_RADIUS,
        cost: buildingsConfig.prices.fish,
        bank: state.purchaseBanks[FISH_STATION_ID] ?? 0,
      }),
    );
  }
  return stations;
}

export function getRequestTruckStation(state: GameState): PurchaseStation[] {
  if (state.requestTruckCooldown > 0) {
    return [];
  }
  const position = PURCHASE_PAD_POSITIONS[REQUEST_TRUCK_STATION_ID];
  if (!position) {
    return [];
  }
  return [
    {
      id: REQUEST_TRUCK_STATION_ID,
      kind: 'request-truck',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: buildingsConfig.prices.requestTruck,
      bank: state.purchaseBanks[REQUEST_TRUCK_STATION_ID] ?? 0,
      locked: false,
    },
  ];
}
