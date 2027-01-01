import { buildingsConfig, clockConfig, economyConfig } from '#/config';
import {
  getCoopEggCapacityForPurchases,
  getCoopLayInterval,
} from '#/game/derived-stats';
import { LAMP_POSTS } from '#/game/progression';
import {
  COOP_PAD_RADIUS,
  DATA_CENTER_PAD_RADIUS,
  getLampPadPosition,
  getMarketingPadPosition,
  getStationFootprint,
  lampStationId,
  PIER_PAD_RADIUS,
  PURCHASE_PAD_RADIUS,
  type PurchaseStation,
  type PurchaseStationKind,
  padPosition,
} from '#/game/stations/positions';
import type { GameState } from '#/game/types';
import {
  getPurchaseCost,
  PURCHASE_DEFINITIONS,
  type PurchaseId,
} from './registry';
import { hasNextLevel, isPurchaseUnlocked } from './selectors';

interface PadOffer {
  id: string;
  kind: PurchaseStationKind;
  /** Purchase track this pad sells the next level of. */
  purchaseId: PurchaseId;
  position: { x: number; z: number };
  radius: number;
  width?: number;
  depth?: number;
  cost: number;
  bank: number;
  locked: boolean;
}

/** Tile/pad id that hosts the next level of a purchase track. */
function padIdForLevel(id: PurchaseId, currentLevel: number): string {
  const next = currentLevel + 1;
  switch (id) {
    case 'silo':
      return 'upgrade-silo';
    case 'harvester':
      return 'upgrade-harvester';
    case 'kitchen':
      return 'upgrade-kitchen';
    case 'cold-cellar':
      return next === 1 ? 'cold-cellar' : 'upgrade-coldCellar';
    case 'chicken-area':
      return next === 1 ? 'chicken-area' : 'upgrade-coop';
    case 'egg-storage':
      return `egg-storage-${next}`;
    case 'bread-storage':
      return `bread-storage-${next}`;
    case 'milk-storage':
      return `milk-storage-${next}`;
    case 'well':
      return 'well-irrigation';
    case 'scythe':
      return 'scythe';
    case 'bakery':
      return 'bakery';
    case 'barn':
      return 'barn-plot';
    case 'cattle-area':
      return 'cattle-area';
    case 'dog-house':
      return 'dog-house';
    case 'pier':
      return 'pier';
    case 'duck':
      return 'duck';
    case 'fish':
      return 'fish';
    case 'trash':
      return 'upgrade-trash';
    case 'data-center':
      return currentLevel < 1 ? 'data-center' : 'datacenter-block';
    default:
      return id;
  }
}

function padKindForPurchase(
  id: PurchaseId,
  nextLevel: number,
): PurchaseStationKind {
  switch (id) {
    case 'barn':
      return 'barn-plot';
    case 'kitchen':
    case 'harvester':
    case 'trash':
      return 'upgrade';
    case 'silo':
    case 'cold-cellar':
    case 'chicken-area':
    case 'bakery':
    case 'cattle-area':
      return nextLevel === 1 ? id : 'upgrade';
    default:
      return id as PurchaseStationKind;
  }
}

/**
 * Derived pad offers: every purchase track whose next level is sold on the
 * map. Buildings keep their plot pad for level 1; later levels relocate to the
 * existing upgrade tiles. Gates are evaluated live so a locked pad appears
 * with `locked: true` instead of vanishing.
 */
export function getPurchasePadOffers(state: GameState): PadOffer[] {
  const offers: PadOffer[] = [];
  for (const id of Object.keys(PURCHASE_DEFINITIONS) as PurchaseId[]) {
    if (!hasNextLevel(state, id)) {
      continue;
    }
    const current = state.purchases[id];
    const nextLevel = current + 1;
    const cost = getPurchaseCost(id, current);
    if (cost === null) {
      continue;
    }
    const padId = padIdForLevel(id, current);
    const kind = padKindForPurchase(id, nextLevel);
    const footprint = getStationFootprint(kind);
    const position = footprint ?? padPosition(padId);
    const radius =
      id === 'pier'
        ? PIER_PAD_RADIUS
        : id === 'data-center'
          ? DATA_CENTER_PAD_RADIUS
          : id === 'chicken-area' && nextLevel > 1
            ? COOP_PAD_RADIUS
            : PURCHASE_PAD_RADIUS;
    offers.push({
      id: padId,
      kind,
      purchaseId: id,
      position: { x: position.x, z: position.z },
      radius,
      ...(footprint ? { width: footprint.width, depth: footprint.depth } : {}),
      cost,
      bank: state.purchaseBanks[id] ?? 0,
      locked: !isPurchaseUnlocked(state, id),
    });
  }
  return offers;
}

export type { PadOffer };
