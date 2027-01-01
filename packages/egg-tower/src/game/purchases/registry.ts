import { buildingsConfig, economyConfig } from '#/config';

/**
 * Every purchasable thing on the farm is a node in this registry. A node owns
 * a stored level in `state.purchases` (0 when unowned). Building + upgrade
 * pairs that are one concept (cold cellar, coop, silo, storage tiers, data
 * center stories, the barn kitchen) are a single track whose first level is
 * the build and later levels are the upgrades.
 */
export const PURCHASE_ORDER = [
  'barn',
  'kitchen',
  'silo',
  'harvester',
  'scythe',
  'cold-cellar',
  'chicken-area',
  'egg-storage',
  'bakery',
  'bread-storage',
  'cattle-area',
  'milk-storage',
  'well',
  'dog-house',
  'pier',
  'duck',
  'fish',
  'trash',
  'data-center',
] as const;

export type PurchaseId = (typeof PURCHASE_ORDER)[number];

export interface PurchaseRequirement {
  node?: PurchaseId;
  minLevel?: number;
  stat?:
    | 'eggsCollected'
    | 'eggsCooked'
    | 'eggsSold'
    | 'eggsLaid'
    | 'wheatHarvested';
  target?: number;
  loansPaidOff?: boolean;
}

export interface PurchaseDefinition {
  /** Stored levels are 0..maxLevel; level 1 is the build for a building. */
  maxLevel: number;
  /** Cost of buying `level` (1-based), or undefined when not purchasable. */
  costs: readonly number[];
  requires: readonly PurchaseRequirement[];
}

const base = buildingsConfig.prices;
const storageCosts = buildingsConfig.storage.tierCosts;

/** Geometric cost curve helper: level 1 costs `baseCost`, each next * growth. */
function curve(baseCost: number, growth: number, levels: number): number[] {
  return Array.from({ length: levels }, (_, index) =>
    Math.round(baseCost * growth ** index),
  );
}

export const PURCHASE_DEFINITIONS: Record<PurchaseId, PurchaseDefinition> = {
  barn: {
    maxLevel: 1,
    costs: [base.barnPlot],
    requires: [],
  },
  // The kitchen upgrades live on the barn; level 1 unlocks them.
  kitchen: {
    maxLevel: buildingsConfig.kitchen.maxLevel,
    costs: curve(55, 1.9, buildingsConfig.kitchen.maxLevel),
    requires: [{ node: 'barn', minLevel: 1 }],
  },
  // Silo is pre-built at level 1 and upgraded from there (capacity 12/24/36).
  silo: {
    maxLevel: buildingsConfig.silo.maxLevel,
    costs: [
      buildingsConfig.silo.upgradeCosts[0],
      buildingsConfig.silo.upgradeCosts[1],
    ],
    requires: [],
  },
  harvester: {
    maxLevel: 1,
    costs: [320],
    requires: [{ stat: 'wheatHarvested', target: 12 }],
  },
  scythe: {
    maxLevel: 1,
    costs: [base.scythe],
    requires: [],
  },
  'cold-cellar': {
    maxLevel: buildingsConfig.upgrades.newMaxLevel,
    costs: curve(70, 1.65, buildingsConfig.upgrades.newMaxLevel),
    requires: [{ node: 'barn', minLevel: 1 }],
  },
  'chicken-area': {
    maxLevel: buildingsConfig.upgrades.coopUpgradeMaxLevel,
    costs: curve(20, 1.8, buildingsConfig.upgrades.coopUpgradeMaxLevel),
    requires: [],
  },
  'egg-storage': {
    maxLevel: 2,
    costs: storageCosts.slice(0, 2),
    requires: [{ node: 'chicken-area', minLevel: 1 }],
  },
  bakery: {
    maxLevel: 1,
    costs: [base.bakery],
    requires: [{ node: 'barn', minLevel: 1 }],
  },
  'bread-storage': {
    maxLevel: 2,
    costs: storageCosts.slice(0, 2),
    requires: [{ node: 'bakery', minLevel: 1 }],
  },
  'cattle-area': {
    maxLevel: 1,
    costs: [base.dairy],
    requires: [{ node: 'barn', minLevel: 1 }],
  },
  'milk-storage': {
    maxLevel: 2,
    costs: storageCosts.slice(0, 2),
    requires: [{ node: 'cattle-area', minLevel: 1 }],
  },
  well: {
    maxLevel: 1,
    costs: [base.well],
    requires: [],
  },
  'dog-house': {
    maxLevel: 1,
    costs: [base.dogHouse],
    requires: [],
  },
  pier: {
    maxLevel: 1,
    costs: [base.pier],
    requires: [],
  },
  duck: {
    maxLevel: 1,
    costs: [base.duck],
    requires: [],
  },
  fish: {
    maxLevel: 1,
    costs: [base.fish],
    requires: [],
  },
  trash: {
    maxLevel: buildingsConfig.trash.maxLevel,
    costs: curve(65, 1.8, buildingsConfig.trash.maxLevel),
    requires: [],
  },
  'data-center': {
    maxLevel: economyConfig.dataCenter.maxLevel,
    costs: Array.from({ length: economyConfig.dataCenter.maxLevel }, (_, i) =>
      Math.round(
        economyConfig.dataCenter.baseCost *
          economyConfig.dataCenter.costGrowth ** i,
      ),
    ),
    requires: [{ loansPaidOff: true }],
  },
};

/**
 * Stored level at a fresh farm: silo and trash are pre-built at level 1, so
 * their first purchasable level is 2. Every other track starts unowned (0).
 */
export const INITIAL_PURCHASE_LEVELS: Partial<Record<PurchaseId, number>> = {
  silo: 1,
  trash: 1,
};

export type PurchaseLevels = Record<PurchaseId, number>;

export function createDefaultPurchases(): PurchaseLevels {
  const levels = {} as Record<PurchaseId, number>;
  for (const id of PURCHASE_ORDER) {
    levels[id] = INITIAL_PURCHASE_LEVELS[id] ?? 0;
  }
  return levels;
}

export function getPurchaseMaxLevel(id: PurchaseId): number {
  return PURCHASE_DEFINITIONS[id].maxLevel;
}

/** Cost of buying the next level after `currentLevel`, or null when maxed. */
export function getPurchaseCost(
  id: PurchaseId,
  currentLevel: number,
): number | null {
  const definition = PURCHASE_DEFINITIONS[id];
  if (currentLevel >= definition.maxLevel) {
    return null;
  }
  return definition.costs[currentLevel] ?? definition.costs.at(-1) ?? null;
}
