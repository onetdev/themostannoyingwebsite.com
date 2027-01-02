import { areAllLoansPaidOff } from '#/game/economy';
import type { GameState } from '#/game/types';
import {
  getPurchaseMaxLevel,
  PURCHASE_DEFINITIONS,
  PURCHASE_ORDER,
  type PurchaseId,
  type PurchaseLevels,
  type PurchaseRequirement,
} from './registry';

/** Read helper for anything that only needs purchase levels. */
export function purchaseLevel(
  purchases: Pick<GameState, 'purchases'> | PurchaseLevels,
  id: PurchaseId,
): number {
  return 'purchases' in purchases ? purchases.purchases[id] : purchases[id];
}

export function isOwned(
  state: Pick<GameState, 'purchases'>,
  id: PurchaseId,
): boolean {
  return state.purchases[id] >= 1;
}

export function isMaxed(
  state: Pick<GameState, 'purchases'>,
  id: PurchaseId,
): boolean {
  return state.purchases[id] >= getPurchaseMaxLevel(id);
}

function requirementMet(
  state: Pick<GameState, 'purchases' | 'stats' | 'loans'>,
  requirement: PurchaseRequirement,
): boolean {
  if (requirement.loansPaidOff) {
    return areAllLoansPaidOff(state);
  }
  if (requirement.node !== undefined) {
    const minLevel = requirement.minLevel ?? 1;
    if (state.purchases[requirement.node] < minLevel) {
      return false;
    }
  }
  if (requirement.stat !== undefined) {
    const target = requirement.target ?? 0;
    if (state.stats[requirement.stat] < target) {
      return false;
    }
  }
  return true;
}

/**
 * True when every requirement of the node's next level is satisfied. The
 * gate is evaluated against the current state, so a node locked by a stat is
 * checked live.
 */
export function isPurchaseUnlocked(
  state: Pick<GameState, 'purchases' | 'stats' | 'loans'>,
  id: PurchaseId,
): boolean {
  return PURCHASE_DEFINITIONS[id].requires.every((requirement) =>
    requirementMet(state, requirement),
  );
}

/**
 * Whether the next level of `id` is offered at all: not maxed and unlocked.
 * A level whose requirements failed is still shown by the drawer, locked.
 */
export function hasNextLevel(
  state: Pick<GameState, 'purchases'>,
  id: PurchaseId,
): boolean {
  return state.purchases[id] < getPurchaseMaxLevel(id);
}

/** Capacity helpers shared by simulation and UI. */
export function getSiloLevel(purchases: PurchaseLevels): number {
  return Math.max(1, Math.floor(purchases.silo));
}

export function getTrashLevel(purchases: PurchaseLevels): number {
  return Math.max(1, Math.floor(purchases.trash));
}

export function getKitchenLevel(purchases: PurchaseLevels): number {
  return Math.max(0, Math.floor(purchases.kitchen));
}

export function getColdCellarLevel(purchases: PurchaseLevels): number {
  return Math.max(0, Math.floor(purchases['cold-cellar']));
}

export function getCoopLevel(purchases: PurchaseLevels): number {
  return Math.max(0, Math.floor(purchases['chicken-area']));
}

export function getStorageTier(
  purchases: PurchaseLevels,
  storage: 'egg-storage' | 'bread-storage' | 'milk-storage',
): number {
  return Math.max(0, Math.floor(purchases[storage]));
}

export function getDataCenterLevel(purchases: PurchaseLevels): number {
  return Math.max(0, Math.floor(purchases['data-center']));
}

/** Compact state of a purchase track, shared by the drawer and the tree. */
export type PurchaseStatus = 'available' | 'owned' | 'locked' | 'maxed';

/** Ordered node ids with a display parent, so the drawer can nest children. */
export const PURCHASE_CHILDREN: Partial<Record<PurchaseId, PurchaseId[]>> = {
  barn: ['kitchen', 'dog-house'],
  silo: ['harvester'],
  'chicken-area': ['egg-storage'],
  bakery: ['bread-storage'],
  'cattle-area': ['milk-storage'],
};

export const PURCHASE_ROOTS: readonly PurchaseId[] = PURCHASE_ORDER.filter(
  (id) => !Object.values(PURCHASE_CHILDREN).some((list) => list?.includes(id)),
);
