import { economyConfig } from '#/config';
import {
  areAllLoansPaidOff,
  type GameState,
  getPurchaseMaxLevel,
  getPurchasePadOffers,
  getPurchaseStations,
  hasNextLevel,
  isStationAffordable,
  type PadOffer,
  type PurchaseId,
} from '#/game';

/** Buildings-drawer tabs. Upgrades live on the building rows, not a tab. */
export type BuildingsTab = 'farm' | 'structures' | 'extras';

/** Actionability of a drawer row or chip. Rows sort by this rank. */
export type ItemStatus = 'purchasable' | 'locked' | 'complete';

export const ITEM_STATUS_RANK: Record<ItemStatus, number> = {
  purchasable: 0,
  locked: 1,
  complete: 2,
};

export type BuildingItemKey =
  | 'barn'
  | 'silo'
  | 'cold-cellar'
  | 'chicken-area'
  | 'cattle-area'
  | 'bakery'
  | 'well'
  | 'dog-house'
  | 'dog'
  | 'pier'
  | 'duck'
  | 'fish'
  | 'trash'
  | 'datacenter'
  | `lamp-${number}`;

export const FARM_TAB_ITEMS: readonly BuildingItemKey[] = [
  'barn',
  'silo',
  'cold-cellar',
  'chicken-area',
  'cattle-area',
  'bakery',
];

export const STRUCTURES_TAB_ITEMS: readonly BuildingItemKey[] = [
  'well',
  'dog-house',
  'dog',
  'pier',
  'duck',
  'fish',
  'trash',
  'datacenter',
];

/** Drawer row -> purchase track it represents (rows without a track are actions). */
const ROW_PURCHASE: Partial<Record<BuildingItemKey, PurchaseId>> = {
  barn: 'barn',
  silo: 'silo',
  'cold-cellar': 'cold-cellar',
  'chicken-area': 'chicken-area',
  'cattle-area': 'cattle-area',
  bakery: 'bakery',
  well: 'well',
  'dog-house': 'dog-house',
  dog: 'dog',
  pier: 'pier',
  duck: 'duck',
  fish: 'fish',
  trash: 'trash',
  datacenter: 'data-center',
};

function offerForPurchase(
  offers: readonly PadOffer[],
  id: PurchaseId,
): PadOffer | undefined {
  return offers.find((station) => station.purchaseId === id);
}

/**
 * Status of one Buildings-drawer row, derived from the same pad offers the
 * world uses. Purchasable = the next level is unlocked; locked = a requirement
 * blocks it; complete = maxed.
 */
export function getBuildingItemStatus(
  state: GameState,
  key: BuildingItemKey,
): ItemStatus {
  if (key.startsWith('lamp-')) {
    const index = Number(key.slice('lamp-'.length));
    return state.lamps[index] ? 'complete' : 'purchasable';
  }
  const purchaseId = ROW_PURCHASE[key];
  if (!purchaseId) {
    return 'purchasable';
  }
  if (isRowComplete(state, key, purchaseId)) {
    return 'complete';
  }
  const offer = offerForPurchase(getPurchasePadOffers(state), purchaseId);
  return offer?.locked ? 'locked' : 'purchasable';
}

/**
 * A row is complete when its own track is maxed and, for the barn, when its
 * child kitchen track is also maxed (the card shows both).
 */
function isRowComplete(
  state: GameState,
  key: BuildingItemKey,
  purchaseId: PurchaseId,
): boolean {
  if (key === 'barn') {
    return !hasNextLevel(state, 'barn') && !hasNextLevel(state, 'kitchen');
  }
  return !hasNextLevel(state, purchaseId);
}

/** Stable sort: purchasable first, then locked, then completed. */
export function sortByItemStatus<T extends { status: ItemStatus }>(
  items: readonly T[],
): T[] {
  return [...items].sort(
    (a, b) => ITEM_STATUS_RANK[a.status] - ITEM_STATUS_RANK[b.status],
  );
}

const FARM_PURCHASES: readonly PurchaseId[] = [
  'barn',
  'silo',
  'cold-cellar',
  'chicken-area',
  'cattle-area',
  'bakery',
  'kitchen',
  'egg-storage',
  'bread-storage',
  'milk-storage',
  'harvester',
];

const STRUCTURES_PURCHASES: readonly PurchaseId[] = [
  'well',
  'dog-house',
  'dog',
  'pier',
  'duck',
  'fish',
  'trash',
  'data-center',
  'scythe',
];

/** True when a tab has any affordable purchase right now (for tab dots). */
export function hasActionableBuildingsTab(
  state: GameState,
  tab: BuildingsTab,
): boolean {
  const offers = getPurchasePadOffers(state);
  if (tab === 'extras') {
    // Lamps are action pads outside the registry, so check their own offers.
    return getPurchaseStations(state).some(
      (station) =>
        station.kind === 'lamp' &&
        !station.locked &&
        isStationAffordable(state, station),
    );
  }
  const ids = tab === 'farm' ? FARM_PURCHASES : STRUCTURES_PURCHASES;
  return offers.some(
    (offer) =>
      ids.includes(offer.purchaseId) &&
      !offer.locked &&
      isStationAffordable(state, offer),
  );
}

/** True when the next level exists but its gate is not met yet. */
export function isPurchaseNextLevelLocked(
  state: GameState,
  id: PurchaseId,
): boolean {
  return (
    hasNextLevel(state, id) &&
    (offerForPurchase(getPurchasePadOffers(state), id)?.locked ?? false)
  );
}

export { areAllLoansPaidOff, economyConfig, getPurchaseMaxLevel };
