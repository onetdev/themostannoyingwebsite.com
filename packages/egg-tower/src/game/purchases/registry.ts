import { buildingsConfig, economyConfig } from '#/config';

/**
 * Every purchasable thing on the farm is a node in this registry. A node owns
 * a stored level in `state.purchases` (0 when unowned, 1 when built). Build
 * and upgrade pairs that are one concept (cold cellar, coop, silo, storage
 * tiers, data center stories) are a single track whose first level is the
 * build and later levels are the upgrades.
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
  'dog',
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

/** Stable presentation keys shared by the tree cards and the world pads. */
export type PurchaseIconKey =
  | 'kitchen'
  | 'snowflake'
  | 'dove'
  | 'wheat'
  | 'tractor'
  | 'trash'
  | 'warehouse'
  | 'scissors'
  | 'egg'
  | 'bread'
  | 'cow'
  | 'milk'
  | 'droplet'
  | 'dog'
  | 'bridge'
  | 'duck'
  | 'fish'
  | 'server';

export interface PurchaseDefinition {
  maxLevel: number;
  /** Glyph key shared by the tree node and its world pad. */
  icon: PurchaseIconKey;
  /**
   * `costs[currentLevel]` is the price of buying the next level. Entries for
   * levels that are pre-built or never sold are undefined.
   */
  costs: readonly (number | undefined)[];
  requires: readonly PurchaseRequirement[];
}

const base = buildingsConfig.prices;
const storageCosts = buildingsConfig.storage.tierCosts;

/** Geometric cost curve starting at `level` (1-based): base, base*growth, ... */
function curve(
  firstCost: number,
  growth: number,
  levels: number,
  startLevel = 0,
): (number | undefined)[] {
  const costs: (number | undefined)[] = Array.from(
    { length: startLevel },
    () => undefined,
  );
  for (let i = 0; i < levels; i += 1) {
    costs.push(Math.round(firstCost * growth ** i));
  }
  return costs;
}

export const PURCHASE_DEFINITIONS: Record<PurchaseId, PurchaseDefinition> = {
  barn: {
    maxLevel: 1,
    icon: 'warehouse',
    costs: [base.barnPlot],
    requires: [],
  },
  // Kitchen upgrades live on the barn; level 1 is the free base kitchen.
  kitchen: {
    maxLevel: buildingsConfig.kitchen.maxLevel,
    icon: 'kitchen',
    costs: curve(55, 1.9, buildingsConfig.kitchen.maxLevel - 1, 1),
    requires: [{ node: 'barn', minLevel: 1 }],
  },
  // Silo is pre-built at level 1 and upgraded to level 2 and 3.
  silo: {
    maxLevel: buildingsConfig.silo.maxLevel,
    icon: 'wheat',
    costs: [undefined, ...buildingsConfig.silo.upgradeCosts],
    requires: [],
  },
  harvester: {
    maxLevel: 1,
    icon: 'tractor',
    costs: curve(320, 1, 1),
    requires: [
      { node: 'silo', minLevel: 1 },
      { stat: 'wheatHarvested', target: 12 },
    ],
  },
  scythe: { maxLevel: 1, icon: 'scissors', costs: [base.scythe], requires: [] },
  // Level 1 is the build (70); levels 2-3 are the cold-cellar upgrade track.
  // The cold cellar churns milk, so it hangs off the cattle area; the barn
  // comes transitively through the cattle area's own requirement.
  'cold-cellar': {
    maxLevel: buildingsConfig.upgrades.newMaxLevel,
    icon: 'snowflake',
    costs: [base.coldCellar, ...curve(70, 1.65, 2)],
    requires: [{ node: 'cattle-area', minLevel: 1 }],
  },
  // Level 1 is the build (20); levels 2-3 are the coop upgrade track.
  'chicken-area': {
    maxLevel: buildingsConfig.upgrades.coopUpgradeMaxLevel,
    icon: 'dove',
    costs: [base.chickenArea, ...curve(40, 1.8, 2)],
    requires: [],
  },
  'egg-storage': {
    maxLevel: 2,
    icon: 'egg',
    costs: storageCosts.slice(0, 2),
    requires: [{ node: 'chicken-area', minLevel: 1 }],
  },
  bakery: {
    maxLevel: 1,
    icon: 'bread',
    costs: [base.bakery],
    requires: [{ node: 'barn', minLevel: 1 }],
  },
  'bread-storage': {
    maxLevel: 2,
    icon: 'bread',
    costs: storageCosts.slice(0, 2),
    requires: [{ node: 'bakery', minLevel: 1 }],
  },
  'cattle-area': {
    maxLevel: 1,
    icon: 'cow',
    costs: [base.dairy],
    requires: [{ node: 'barn', minLevel: 1 }],
  },
  'milk-storage': {
    maxLevel: 2,
    icon: 'milk',
    costs: storageCosts.slice(0, 2),
    requires: [{ node: 'cattle-area', minLevel: 1 }],
  },
  well: { maxLevel: 1, icon: 'droplet', costs: [base.well], requires: [] },
  'dog-house': {
    maxLevel: 1,
    icon: 'dog',
    costs: [base.dogHouse],
    requires: [],
  },
  dog: {
    maxLevel: 1,
    icon: 'dog',
    costs: [base.dog],
    requires: [{ node: 'dog-house', minLevel: 1 }],
  },
  pier: { maxLevel: 1, icon: 'bridge', costs: [base.pier], requires: [] },
  duck: {
    maxLevel: 1,
    icon: 'duck',
    costs: [base.duck],
    requires: [{ node: 'pier', minLevel: 1 }],
  },
  fish: {
    maxLevel: 1,
    icon: 'fish',
    costs: [base.fish],
    requires: [{ node: 'pier', minLevel: 1 }],
  },
  trash: {
    maxLevel: buildingsConfig.trash.maxLevel,
    icon: 'trash',
    costs: [undefined, ...curve(65, 1.8, 2)],
    requires: [],
  },
  'data-center': {
    maxLevel: economyConfig.dataCenter.maxLevel,
    icon: 'server',
    costs: curve(
      economyConfig.dataCenter.baseCost,
      economyConfig.dataCenter.costGrowth,
      economyConfig.dataCenter.maxLevel,
    ),
    requires: [{ node: 'barn', minLevel: 1 }, { loansPaidOff: true }],
  },
};

/**
 * Stored level at a fresh farm: silo and trash are pre-built at level 1 and
 * the kitchen track starts at its free base level.
 */
export const INITIAL_PURCHASE_LEVELS: Partial<Record<PurchaseId, number>> = {
  silo: 1,
  trash: 1,
  kitchen: 1,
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
  const cost = definition.costs[currentLevel];
  return cost ?? null;
}
