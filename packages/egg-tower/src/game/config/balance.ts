import { EGG_TOWER_CONFIG } from '#/config';
import type { LoanMilestoneId, LoanOfferId } from '#/game/types';

const { clock, economy, farm, persistence, simulation } = EGG_TOWER_CONFIG;

export const EGG_TOWER_SAVE_VERSION = persistence.saveVersion;
// Starter farm: the player begins with a fresh yard that has no chicken area yet.
export const CHICKEN_AREA_COST = economy.chickenAreaCost;
// Starting wallet: covers the barn plot and the scythe so a debt-free farm
// can keep the wheat → feed → egg loop running without a loan.
export const STARTER_CASH = economy.starterCash;
// Barn plot + optional buildings (prices set the early-to-mid game curve).
export const BARN_PLOT_COST = economy.barnPlotCost;
export const SILO_BASE_CAPACITY = economy.siloBaseCapacity;
export const SILO_CAPACITY_PER_LEVEL = economy.siloCapacityPerLevel;
export const SILO_MAX_LEVEL = economy.siloMaxLevel;
/** Upgrade costs for silo levels 2 and 3 (index 0 = level 2). */
export const SILO_UPGRADE_COSTS = economy.siloUpgradeCosts;
export const SCYTHE_COST = economy.scytheCost;
export const BAKERY_COST = economy.bakeryCost;
export const COLD_CELLAR_COST = economy.coldCellarCost;
export const WELL_COST = economy.wellCost;
export const DOG_HOUSE_COST = economy.dogHouseCost;
export const PIER_COST = economy.pierCost;
export const DUCK_COST = economy.duckCost;
export const FISH_COST = economy.fishCost;
/** Pond feeding: one carried wheat per feed, with a dwell and a short cooldown. */
export const POND_FEED_RADIUS = farm.pondFeedRadius;
export const POND_FEED_DWELL_SECONDS = farm.pondFeedDwellSeconds;
export const POND_FEED_COOLDOWN_SECONDS = farm.pondFeedCooldownSeconds;
export const POND_FEED_CRUMB_COUNT = farm.pondFeedCrumbCount;
export const REQUEST_TRUCK_COST = economy.requestTruckCost;
export const DAIRY_COST = economy.dairyCost;
export const CATTLE_AREA_COST = DAIRY_COST;
export const DAIRY_BASE_CAPACITY = economy.dairyBaseCapacity;
export const DAIRY_CAPACITY_PER_LEVEL = economy.dairyCapacityPerLevel;
/** Cattle area keeps its level field for milk-storage tiers and GLB tiers. */
export const DAIRY_MAX_LEVEL = economy.dairyMaxLevel;
export const DAIRY_FILL_INTERVAL = economy.dairyFillIntervalSeconds;
export const COW_PRICE = economy.cowPrice;
export const MAX_COWS = economy.maxCows;
export const MILK_INTERVAL_SECONDS = economy.milkIntervalSeconds;
export const NEW_UPGRADE_MAX_LEVEL = economy.newUpgradeMaxLevel;
export const COLD_CELLAR_ROT_REDUCTION_PER_LEVEL =
  economy.coldCellarRotReductionPerLevel;
export const LAMP_PRICE = economy.lampPrice;
export const MARKETING_COST = economy.marketingCost;
export const MARKETING_DURATION = economy.marketingDurationSeconds;
/** Star-customer chance bonus while a marketing campaign is active. */
export const MARKETING_STAR_CHANCE_BONUS = economy.marketingStarChanceBonus;
/** Extra customer order size while a marketing campaign is active. */
export const MARKETING_ORDER_BONUS = economy.marketingOrderBonus;
/** One-time building and tool prices. */
export const TRASH_BASE_CAPACITY = economy.trashBaseCapacity;
export const TRASH_CAPACITY_PER_LEVEL = economy.trashCapacityPerLevel;
export const TRASH_MAX_LEVEL = economy.trashMaxLevel;
/** Storage pads are single-purchase tiers: #1 costs 35, #2 costs 63. */
export const STORAGE_TIER_COSTS = economy.storageTierCosts;
export const STORAGE_BASE_COST = economy.storageBaseCost;
export const STORAGE_COST_GROWTH = economy.storageCostGrowth;
export const BREAD_STORAGE_CAPACITY_PER_TIER =
  economy.breadStorageCapacityPerTier;
// Wheat loop tuning.
export const WHEAT_CLUMP_REGROW_SECONDS = farm.wheatClumpRegrowSeconds;
export const WHEAT_PER_CUT = farm.wheatPerCut;
/** Seconds of standing near a mature clump to hand-pick one sheaf without a scythe. */
export const WHEAT_HAND_PICK_SECONDS = farm.wheatHandPickSeconds;
export const WHEAT_HAND_PICK_YIELD = farm.wheatHandPickYield;
/** One-level well modifiers. */
export const WELL_WHEAT_YIELD_BONUS = farm.wellWheatYieldBonus;
export const WELL_REGROW_MULTIPLIER = farm.wellRegrowMultiplier;
export const WELL_HAND_PICK_MULTIPLIER = farm.wellHandPickMultiplier;
export const WHEAT_FEED_PER_HEN_PER_SECOND = farm.wheatFeedPerHenPerSecond;
/** Wheat one cow consumes per second while the pasture is producing. */
export const FLOUR_MILL_SECONDS = economy.flourMillSeconds;
export const BREAD_BAKE_SECONDS = economy.breadBakeSeconds;
export const BREAD_PRICE = economy.breadPrice;
export const MILK_PRICE = economy.milkPrice;
export const CHEESE_PRICE = economy.cheesePrice;
export const CHEESE_CHURN_SECONDS = economy.cheeseChurnSeconds;
export const BUTTER_PRICE = economy.butterPrice;
export const BUTTER_CHURN_SECONDS = economy.butterChurnSeconds;
export const DAIRY_PRODUCT_CAPACITY = economy.dairyProductCapacity;
export const FLOUR_CAPACITY = economy.flourCapacity;
export const BREAD_CAPACITY = economy.breadCapacity;
export const EGG_TOWER_SAVE_KEY = persistence.saveKey;
export const KITCHEN_MAX_LEVEL = economy.kitchenMaxLevel;
export const COOP_UPGRADE_MAX_LEVEL = economy.coopUpgradeMaxLevel;
export const CUSTOMER_COLOR_COUNT = EGG_TOWER_CONFIG.customers.colorCount;
export const MAX_STEP_SECONDS = clock.maxStepSeconds;
export const STAR_BONUS_MULTIPLIER = economy.starBonusMultiplier;
export const CUSTOMER_WALK_SPEED = EGG_TOWER_CONFIG.customers.walkSpeed;
export const CUSTOMER_ARRIVE_DISTANCE =
  EGG_TOWER_CONFIG.customers.arriveDistance;

/** Half a game day: request-truck cooldown. */
export const HALF_DAY_SECONDS = clock.dayLengthSeconds / 2;

/** Base-only economy constants (no market/kitchen/worker multipliers). */
export const RAW_EGG_PRICE = economy.rawEggPrice;
export const COOKED_EGG_PRICE = economy.cookedEggPrice;
export const HEN_COST = economy.henCost;
export const LAY_INTERVAL_SECONDS = economy.layIntervalSeconds;
export const COOP_BASE_CAPACITY = economy.coopBaseCapacity;
export const COOP_CAPACITY_PER_LEVEL = economy.coopCapacityPerLevel;
export const HEN_BASE_CAPACITY = economy.henBaseCapacity;
export const HEN_CAPACITY_PER_LEVEL = economy.henCapacityPerLevel;
export const EMPLOYEE_BASE_CAPACITY = economy.employeeBaseCapacity;
export const EMPLOYEE_BASE_SPEED = economy.employeeBaseSpeed;
export const KITCHEN_BASE_BATCH = economy.kitchenBaseBatch;
export const KITCHEN_BATCH_PER_LEVEL = economy.kitchenBatchPerLevel;
export const KITCHEN_BASE_COOK_DURATION =
  economy.kitchenBaseCookDurationSeconds;
export const KITCHEN_COOK_DURATION_PER_LEVEL =
  economy.kitchenCookDurationPerLevel;
export const KITCHEN_BASE_RAW_CAPACITY = economy.kitchenBaseRawCapacity;
export const KITCHEN_CAPACITY_PER_LEVEL = economy.kitchenCapacityPerLevel;

export interface LoanOffer {
  id: LoanOfferId;
  principal: number;
  garnishRate: number;
  milestones: readonly { id: LoanMilestoneId; threshold: number }[];
}

/**
 * Optional loans the player can take from the Loan drawer. Up to three loans
 * can be stacked per run; every unpaid loan takes its garnish from each sale.
 */
export const LOAN_OFFERS: Record<LoanOfferId, LoanOffer> = {
  small: {
    id: 'small',
    principal: 1_000,
    garnishRate: 0.15,
    milestones: [
      { id: 'coopYard', threshold: 250 },
      { id: 'pond', threshold: 500 },
      { id: 'barn', threshold: 750 },
      { id: 'land', threshold: 1_000 },
    ],
  },
  medium: {
    id: 'medium',
    principal: 3_000,
    garnishRate: 0.25,
    milestones: [
      { id: 'coopYard', threshold: 600 },
      { id: 'pond', threshold: 1_200 },
      { id: 'barn', threshold: 2_100 },
      { id: 'land', threshold: 3_000 },
    ],
  },
  large: {
    id: 'large',
    principal: 7_000,
    garnishRate: 0.3,
    milestones: [
      { id: 'coopYard', threshold: 1_500 },
      { id: 'pond', threshold: 3_000 },
      { id: 'barn', threshold: 5_000 },
      { id: 'land', threshold: 7_000 },
    ],
  },
};

export const LOAN_OFFER_ORDER: readonly LoanOfferId[] = [
  'small',
  'medium',
  'large',
];

export const MAX_LOANS = economy.maxLoans;

// Eggs spoil after this many seconds on a coop, kitchen, stand or in a carry
// (half of the 240-second in-game day).
export const EGG_ROT_SECONDS = economy.eggRotSeconds;

// Walking this close to the trash bin discards carried and nearby rotten eggs.
export const TRASH_INTERACTION_RADIUS = simulation.trashInteractionRadius;

export const DATA_CENTER_MAX_LEVEL = economy.dataCenterMaxLevel;
export const DATA_CENTER_BASE_COST = economy.dataCenterBaseCost;
export const DATA_CENTER_COST_GROWTH = economy.dataCenterCostGrowth;
