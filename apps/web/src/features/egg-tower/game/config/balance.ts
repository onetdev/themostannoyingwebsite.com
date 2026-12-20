import type { LoanMilestoneId, LoanOfferId } from '../types';

export const EGG_TOWER_SAVE_VERSION = 2 as const;
// Starting wallet: covers the barn plot and the early upgrades so a debt-free
// farm can keep the corn → feed → egg loop running without a loan.
export const STARTER_CASH = 50;
// Barn plot + optional buildings (prices set the early-to-mid game curve).
export const BARN_PLOT_COST = 25;
export const SILO_BASE_COST = 15;
export const SILO_COST_GROWTH = 1.8;
export const SILO_BASE_CAPACITY = 12;
export const SILO_CAPACITY_PER_LEVEL = 12;
export const SILO_MAX_LEVEL = 3;
export const SCYTHE_COST = 10;
export const BAKERY_COST = 220;
export const DAIRY_COST = 260;
export const DAIRY_BASE_CAPACITY = 8;
export const DAIRY_CAPACITY_PER_LEVEL = 4;
export const DAIRY_MAX_LEVEL = 3;
export const DAIRY_FILL_INTERVAL = 4;
export const NEW_UPGRADE_MAX_LEVEL = 3;
export const COLD_CELLAR_ROT_REDUCTION_PER_LEVEL = 0.15;
export const GUARD_DOG_INTERVAL_MULTIPLIER_PER_LEVEL = 1.25;
export const GUARD_DOG_PROTECTED_HENS_PER_LEVEL = 1;
export const MARKETING_STAR_CHANCE_PER_LEVEL = 0.04;
export const MARKETING_ORDER_BONUS_PER_LEVEL = 1;
export const BAKERY_SPEED_PER_LEVEL = 0.3;
export const BAKERY_BATCH_PER_LEVEL = 1;
export const DAIRY_SPEED_PER_LEVEL = 0.3;
export const DAIRY_BATCH_PER_LEVEL = 1;
// Corn loop tuning.
export const CORN_CLUMP_REGROW_SECONDS = 35;
export const CORN_PER_CUT = 2;
/** Seconds of standing near a mature clump to hand-pick one cob without a scythe. */
export const CORN_HAND_PICK_SECONDS = 2.5;
export const CORN_HAND_PICK_YIELD = 1;
/** Extra corn yielded per Irrigation level beyond the first. */
export const CORN_YIELD_PER_IRRIGATION_LEVEL = 1;
/** Fraction of regrow time shaved off per Irrigation level beyond the first. */
export const CORN_REGROW_PER_IRRIGATION_LEVEL = 0.15;
/** Fraction of the hand-pick hold time shaved off per Irrigation level. */
export const HAND_PICK_SPEED_PER_IRRIGATION_LEVEL = 0.2;
export const CORN_FEED_PER_HEN_PER_SECOND = 1 / 30;
export const CORNBREAD_PRICE = 9;
export const CHEESE_PRICE = 11;
export const BUTTER_PRICE = 8;
export const KITCHEN_BASE_MILL_DURATION = 2.2;
export const KITCHEN_BASE_BAKE_DURATION = 3.2;
export const KITCHEN_BASE_CHURN_DURATION = 2.8;
export const DAIRY_PRODUCT_CAPACITY = 10;
export const CORNMEAL_CAPACITY = 8;
export const CORNBREAD_CAPACITY = 8;
export const EGG_TOWER_SAVE_KEY = 'egg-tower-save-v2';
export const EGG_TOWER_MAX_UPGRADE_LEVEL = 5;
export const KITCHEN_MAX_LEVEL = 3;
export const COOP_UPGRADE_MAX_LEVEL = 3;
export const CUSTOMER_COLOR_COUNT = 4;
export const MAX_STEP_SECONDS = 0.1;
export const STAR_BONUS_MULTIPLIER = 2;
export const CUSTOMER_WALK_SPEED = 2.4;
export const CUSTOMER_ARRIVE_DISTANCE = 0.08;

// One real-world minute is compressed into one in-game day.
export const DAY_SECONDS = 60;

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

export const MAX_LOANS = LOAN_OFFER_ORDER.length;

// Eggs spoil after this many seconds on a coop, kitchen, stand or in a carry
// (one game day is 60 seconds, so eggs rot after roughly two days).
export const EGG_ROT_SECONDS = 120;

// Walking this close to the trash bin discards carried and nearby rotten eggs.
export const TRASH_INTERACTION_RADIUS = 2.2;

export const RAW_EGG_PRICE = 3;
export const RAW_EGG_PRICE_PER_MARKET = 1.5;
export const COOKED_EGG_PRICE = 7;
export const COOKED_EGG_PRICE_PER_MARKET = 2;
export const COOKED_EGG_PRICE_PER_KITCHEN = 4;
export const HEN_COST = 15;
export const COOP_LAY_BASE_INTERVAL = 3.2;
export const COOP_BASE_CAPACITY = 4;
export const COOP_CAPACITY_PER_LEVEL = 4;
export const HEN_BASE_CAPACITY = 3;
export const HEN_CAPACITY_PER_LEVEL = 2;
export const COOP_QUOTA_BASE_COST = 40;
export const COOP_QUOTA_COST_GROWTH = 1.8;
export const COOP_STORAGE_BASE_COST = 35;
export const COOP_STORAGE_COST_GROWTH = 1.8;

export const EMPLOYEE_BASE_CAPACITY = 4;
export const EMPLOYEE_CAPACITY_PER_WORKER_LEVEL = 2;
export const EMPLOYEE_BASE_SPEED = 3.4;
export const EMPLOYEE_SPEED_PER_WORKER_LEVEL = 0.4;

export const KITCHEN_BASE_BATCH = 1;
export const KITCHEN_BATCH_PER_LEVEL = 4;
export const KITCHEN_BASE_COOK_DURATION = 2.5;
export const KITCHEN_COOK_DURATION_PER_LEVEL = 0.7;
export const KITCHEN_BASE_RAW_CAPACITY = 8;
export const KITCHEN_CAPACITY_PER_LEVEL = 8;

export const DATA_CENTER_MAX_LEVEL = 5;
export const DATA_CENTER_BASE_COST = 3_000;
export const DATA_CENTER_COST_GROWTH = 2;
