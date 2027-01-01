import { buildingsConfig, economyConfig } from '#/config';
import {
  getAutomationRequirementProgress,
  getHenCapacity,
} from '#/game/derived-stats';
import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  LAMP_POSTS,
} from '#/game/progression';
import { getPurchasePadOffers } from '#/game/purchases/pads';
import {
  ADD_HEN_STATION_ID,
  automationStationId,
  COW_STATION_ID,
  getCoopPadPosition,
  getCowPadPosition,
  getLampPadPosition,
  getMarketingPadPosition,
  lampStationId,
  MARKETING_STATION_ID,
  PURCHASE_PAD_POSITIONS,
  PURCHASE_PAD_RADIUS,
  type PurchaseStation,
  REQUEST_TRUCK_STATION_ID,
} from '#/game/stations/positions';
import type { GameState } from '#/game/types';

export { getPurchasePadOffers } from '#/game/purchases/pads';

function getMarketingStation(state: GameState): PurchaseStation[] {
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

function getLampStations(state: GameState): PurchaseStation[] {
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

function getCowStation(state: GameState): PurchaseStation[] {
  if (state.purchases['cattle-area'] < 1) {
    return [];
  }
  const dairy = state.buildings.dairy;
  if (dairy.cows >= buildingsConfig.dairy.maxCows) {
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

function getRequestTruckStation(state: GameState): PurchaseStation[] {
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

function getHenStation(state: GameState): PurchaseStation[] {
  const coop = state.coops[0];
  if (!coop?.unlocked) {
    return [];
  }
  if (coop.hens >= getHenCapacity(state.purchases['chicken-area'])) {
    return [];
  }
  const position = getCoopPadPosition(coop, 'hen');
  return [
    {
      id: ADD_HEN_STATION_ID,
      kind: 'coop-hen',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: buildingsConfig.prices.hen,
      bank: state.purchaseBanks[ADD_HEN_STATION_ID] ?? 0,
      locked: false,
    },
  ];
}

function getAutomationStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  for (const id of AUTOMATION_ORDER) {
    if (state.automation[id]) {
      continue;
    }
    if (
      state.purchases.barn < 1 &&
      (id === 'autoCollector' || id === 'autoCook' || id === 'shopkeeper')
    ) {
      continue;
    }
    if (id === 'milkHand' && state.purchases['cattle-area'] < 1) {
      continue;
    }
    const stationId = automationStationId(id);
    const position = PURCHASE_PAD_POSITIONS[stationId];
    if (!position) {
      continue;
    }
    const definition = AUTOMATION_DEFINITIONS[id];
    stations.push({
      id: stationId,
      kind: 'automation',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: definition.cost,
      bank: state.purchaseBanks[stationId] ?? 0,
      locked: !getAutomationRequirementProgress(state.stats, id).met,
    });
  }
  return stations;
}

/**
 * All pads shown on the map right now: the purchase-registry tracks plus the
 * non-track actions (marketing, lamps, cows, request truck) and the hired
 * crew pads.
 */
export function getPurchaseStations(state: GameState): PurchaseStation[] {
  return [
    ...getPurchasePadOffers(state).map((offer) => ({
      id: offer.id,
      kind: offer.kind,
      x: offer.position.x,
      z: offer.position.z,
      radius: offer.radius,
      ...(offer.width !== undefined ? { width: offer.width } : {}),
      ...(offer.depth !== undefined ? { depth: offer.depth } : {}),
      cost: offer.cost,
      bank: offer.bank,
      locked: offer.locked,
      purchaseId: offer.purchaseId,
    })),
    ...getHenStation(state),
    ...getMarketingStation(state),
    ...getLampStations(state),
    ...getCowStation(state),
    ...getRequestTruckStation(state),
    ...getAutomationStations(state),
  ];
}
