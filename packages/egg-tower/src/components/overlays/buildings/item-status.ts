import { economyConfig } from '#/config';
import {
  areAllLoansPaidOff,
  type GameState,
  getPurchaseStations,
  getUpgradeMaxLevel,
  type PurchaseStation,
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
  'pier',
  'duck',
  'fish',
  'trash',
  'datacenter',
];

function stationMap(state: GameState): Map<string, PurchaseStation> {
  return new Map(
    getPurchaseStations(state).map((station) => [station.id, station]),
  );
}

function offerStatus(station: PurchaseStation | undefined): ItemStatus {
  if (!station) {
    return 'complete';
  }
  return station.locked ? 'locked' : 'purchasable';
}

function anyUnlocked(
  stations: Map<string, PurchaseStation>,
  ids: readonly string[],
): boolean {
  return ids.some((id) => {
    const station = stations.get(id);
    return station !== undefined && !station.locked;
  });
}

/**
 * Status of one Buildings-drawer row, derived from the same station catalog
 * the world pads use plus the drawer's own prerequisite gates. Purchasable =
 * at least one unlocked, not-yet-complete purchase is offered for the item.
 */
export function getBuildingItemStatus(
  state: GameState,
  key: BuildingItemKey,
): ItemStatus {
  const stations = stationMap(state);
  const buildings = state.buildings;

  if (key.startsWith('lamp-')) {
    const index = Number(key.slice('lamp-'.length));
    return state.lamps[index] ? 'complete' : 'purchasable';
  }

  switch (key) {
    case 'barn':
      if (!buildings.barnBuilt) {
        return stations.has('barn-plot') ? 'purchasable' : 'complete';
      }
      return state.upgrades.kitchen >= getUpgradeMaxLevel('kitchen')
        ? 'complete'
        : 'purchasable';
    case 'silo': {
      if (!buildings.silo.built) {
        return stations.has('silo') ? 'purchasable' : 'complete';
      }
      return anyUnlocked(stations, ['upgrade-silo', 'upgrade-harvester'])
        ? 'purchasable'
        : 'complete';
    }
    case 'cold-cellar':
      if (!buildings.barnBuilt && !buildings.coldCellar) {
        return 'locked';
      }
      if (!buildings.coldCellar) {
        return 'purchasable';
      }
      return state.upgrades.coldCellar >= getUpgradeMaxLevel('coldCellar')
        ? 'complete'
        : 'purchasable';
    case 'chicken-area': {
      if (!buildings.chickenArea) {
        return stations.has('chicken-area') ? 'purchasable' : 'complete';
      }
      return anyUnlocked(stations, [
        'add-hen',
        'upgrade-coop',
        'egg-storage-1',
        'egg-storage-2',
      ])
        ? 'purchasable'
        : 'complete';
    }
    case 'cattle-area':
      if (!buildings.dairy.built) {
        return buildings.barnBuilt ? 'purchasable' : 'locked';
      }
      return anyUnlocked(stations, ['cow', 'milk-storage-1', 'milk-storage-2'])
        ? 'purchasable'
        : 'complete';
    case 'bakery':
      if (!buildings.bakery) {
        return buildings.barnBuilt ? 'purchasable' : 'locked';
      }
      return anyUnlocked(stations, ['bread-storage-1', 'bread-storage-2'])
        ? 'purchasable'
        : 'complete';
    case 'well':
      return offerStatus(stations.get('well-irrigation'));
    case 'dog-house':
      return offerStatus(stations.get('dog-house'));
    case 'pier':
      return offerStatus(stations.get('pier'));
    case 'duck':
      return offerStatus(stations.get('duck'));
    case 'fish':
      return offerStatus(stations.get('fish'));
    case 'trash':
      return anyUnlocked(stations, ['upgrade-trash'])
        ? 'purchasable'
        : 'complete';
    case 'datacenter': {
      if (!areAllLoansPaidOff(state)) {
        return 'locked';
      }
      if (state.dataCenterLevel >= economyConfig.dataCenter.maxLevel) {
        return 'complete';
      }
      return anyUnlocked(stations, ['data-center', 'datacenter-block'])
        ? 'purchasable'
        : 'complete';
    }
    default:
      return 'purchasable';
  }
}

/** Stable sort: purchasable first, then locked, then completed. */
export function sortByItemStatus<T extends { status: ItemStatus }>(
  items: readonly T[],
): T[] {
  return [...items].sort(
    (a, b) => ITEM_STATUS_RANK[a.status] - ITEM_STATUS_RANK[b.status],
  );
}

/** True when a station's remaining cost is covered by the wallet. */
export function isStationAffordable(
  state: Pick<GameState, 'coins'>,
  station: { cost: number; bank: number },
): boolean {
  const remaining = Math.max(0, station.cost - station.bank);
  return remaining <= 0 || state.coins + 0.005 >= remaining;
}

const FARM_STATION_IDS = new Set([
  'barn-plot',
  'silo',
  'cold-cellar',
  'upgrade-kitchen',
  'upgrade-silo',
  'upgrade-harvester',
  'upgrade-coldCellar',
  'upgrade-coop',
  'add-hen',
  'egg-storage-1',
  'egg-storage-2',
  'bread-storage-1',
  'bread-storage-2',
  'milk-storage-1',
  'milk-storage-2',
  'cow',
  'chicken-area',
  'cattle-area',
  'bakery',
]);

const STRUCTURES_STATION_IDS = new Set([
  'well-irrigation',
  'dog-house',
  'pier',
  'duck',
  'fish',
  'upgrade-trash',
  'data-center',
  'datacenter-block',
]);

/** True when a tab has any affordable purchase right now (for tab dots). */
export function hasActionableBuildingsTab(
  state: GameState,
  tab: BuildingsTab,
): boolean {
  const stations = getPurchaseStations(state).filter(
    (station) => !station.locked && isStationAffordable(state, station),
  );
  if (tab === 'extras') {
    return stations.some((station) => station.kind === 'lamp');
  }
  if (tab === 'farm') {
    return stations.some((station) => FARM_STATION_IDS.has(station.id));
  }
  return stations.some(
    (station) => !FARM_STATION_IDS.has(station.id) && station.kind !== 'lamp',
  );
}
