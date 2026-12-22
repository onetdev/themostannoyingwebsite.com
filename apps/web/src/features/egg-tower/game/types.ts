export interface Vec2 {
  x: number;
  z: number;
}

/** A locked clock phase set by the `WHATWEDOINTHESHADOWS` / `ITSHIGHNOON` cheats. */
export type TimeOverride = 'midnight' | 'noon' | null;

export interface GameInput {
  move: Vec2;
}

export type ProductId =
  | 'rawEgg'
  | 'cookedEgg'
  | 'corn'
  | 'cornmeal'
  | 'cornbread'
  | 'milk'
  | 'cheese'
  | 'butter';

export type TransferTarget =
  | 'worker'
  | 'employee'
  | 'kitchen'
  | 'stand'
  | 'market'
  | 'trash'
  | 'silo'
  | 'truck';

export interface EggTransferEvent {
  type: 'egg-transfer';
  from: Vec2;
  to: Vec2;
  toTarget: TransferTarget;
  count: number;
  cooked: boolean;
  product?: ProductId;
}

export interface SaleEvent {
  type: 'sale';
  gross: number;
  wallet: number;
  garnish: number;
  x: number;
  z: number;
  isStar: boolean;
}

export type LoanMilestoneId = 'coopYard' | 'pond' | 'barn' | 'land';

export type PickupTruckPhase =
  'away' | 'arriving' | 'parked' | 'loading' | 'leaving';
export type LoanOfferId = 'small' | 'medium' | 'large';

export interface LoanMilestoneEvent {
  type: 'loan-milestone';
  offerId: LoanOfferId;
  milestoneId: LoanMilestoneId;
  remaining: number;
}

export interface WeaselAteEvent {
  type: 'weasel-ate';
  coopIndex: number;
  x: number;
  z: number;
  hensLeft: number;
}

export interface TruckSoldEvent {
  type: 'truck-sold';
  count: number;
  gross: number;
  wallet: number;
  garnish: number;
  x: number;
  z: number;
}

export interface TruckArrivedEvent {
  type: 'truck-arrived';
  x: number;
  z: number;
}

export interface TruckDepartedEvent {
  type: 'truck-departed';
  x: number;
  z: number;
}

export interface ExplosionState {
  id: number;
  x: number;
  z: number;
  startedAt: number;
}

export interface CustomerExplodedEvent {
  type: 'customer-exploded';
  id: number;
  x: number;
  z: number;
}

export interface PurchaseCompleteEvent {
  type: 'purchase-complete';
  stationId: string;
  kind: import('./stations').PurchaseStationKind;
}

export type SimulationEvent =
  | EggTransferEvent
  | SaleEvent
  | LoanMilestoneEvent
  | WeaselAteEvent
  | CustomerExplodedEvent
  | PurchaseCompleteEvent
  | TruckSoldEvent
  | TruckArrivedEvent
  | TruckDepartedEvent;

export interface CoopState {
  id: string;
  x: number;
  z: number;
  unlocked: boolean;
  hens: number;
  eggs: number;
  rotten: number;
  layTimer: number;
  rotTimer: number;
  bank: number;
  quotaLevel: number;
  quotaBank: number;
  storageLevel: number;
  storageBank: number;
}

export interface KitchenState {
  raw: number;
  cooked: number;
  rawRotten: number;
  cookedRotten: number;
  cornmealRotten: number;
  cookTimer: number;
  rawRotTimer: number;
  cookedRotTimer: number;
  // Bakery & dairy stocks and timers (defaults keep old saves valid).
  cornmeal: number;
  cornbread: number;
  milk: number;
  milkRotten: number;
  cheese: number;
  butter: number;
  cornbreadRotten: number;
  cheeseRotten: number;
  butterRotten: number;
  bakeTimer: number;
  churnTimer: number;
  millTimer: number;
  cornmealRotTimer: number;
  cornbreadRotTimer: number;
  milkRotTimer: number;
  cheeseRotTimer: number;
  butterRotTimer: number;
}

export interface OrderLine {
  product: ProductId;
  count: number;
  remaining: number;
}

export type CustomerPhase = 'walking' | 'waiting' | 'leaving';
export type CustomerLeaveReason = 'served' | 'angry' | null;

export interface CustomerState {
  id: number;
  colorIndex: number;
  phase: CustomerPhase;
  x: number;
  z: number;
  facing: number;
  demand: number;
  remaining: number;
  order: OrderLine[];
  anger: number;
  patience: number;
  isStar: boolean;
  served: boolean;
  leaveReason: CustomerLeaveReason;
}

export interface QueueStandState {
  raw: number;
  cooked: number;
  rawRotten: number;
  cookedRotten: number;
  rawRotTimer: number;
  cookedRotTimer: number;
  cornbread: number;
  cheese: number;
  butter: number;
  cornbreadRotten: number;
  cheeseRotten: number;
  butterRotten: number;
  cornbreadRotTimer: number;
  cheeseRotTimer: number;
  butterRotTimer: number;
}

export interface MarketState {
  x: number;
  z: number;
  customers: CustomerState[];
  stand: QueueStandState;
  nextCustomerTimer: number;
  nextCustomerId: number;
}

export interface WorkerState {
  x: number;
  z: number;
  facing: number;
  carriedRaw: number;
  carriedCooked: number;
  carriedRotten: number;
  carriedRotTimer: number;
  carriedCorn: number;
  carriedMilk: number;
  target: Vec2 | null;
  /** Click-to-move waypoints from pathfinding; the last one is `target`. */
  path: Vec2[];
  isMoving: boolean;
  /** Seconds held near a mature corn clump while hand-picking. */
  handPickTimer: number;
  /** Clump index currently being hand-picked, or -1. */
  handPickTarget: number;
}

export interface AutomationState {
  autoCollector: boolean;
  autoCook: boolean;
  marketRunner: boolean;
  autoTrash: boolean;
  farmhand: boolean;
  harvester: boolean;
}

export type EmployeeId =
  | 'autoCollector'
  | 'autoCook'
  | 'marketRunner'
  | 'autoTrash'
  | 'farmhand'
  | 'harvester';
export type EmployeeGoal =
  | 'idle'
  | 'collect'
  | 'deliver-kitchen'
  | 'deliver-stand'
  | 'collect-rotten'
  | 'deliver-trash'
  | 'cut-corn'
  | 'deliver-silo'
  | 'collect-milk'
  | 'deliver-barn';

export type RottenSource = 'coop' | 'kitchen' | 'stand';

export interface EmployeeState {
  id: EmployeeId;
  x: number;
  z: number;
  facing: number;
  goal: EmployeeGoal;
  targetCoop: number;
  rottenSource: RottenSource | null;
  path: Vec2[];
  carriedRaw: number;
  carriedCooked: number;
  carriedRotten: number;
  carriedRotTimer: number;
  carriedCorn: number;
  carriedMilk: number;
  carriedSpecialty: { product: ProductId; count: number }[];
  cornTarget: number;
  timer: number;
}

export interface UpgradeLevels {
  worker: number;
  market: number;
  kitchen: number;
  queue: number;
  coldCellar: number;
  irrigation: number;
  guardDog: number;
  marketing: number;
  bakery: number;
  dairy: number;
}

export interface LoanState {
  id: LoanOfferId;
  remaining: number;
  paid: number;
  milestonesReached: number;
}

export interface AccountingState {
  timer: number;
  payrollUnpaid: boolean;
  /** Consecutive days ending with a negative wallet (3 ends the run). */
  negativeStreak: number;
}

export interface CornClumpState {
  id: number;
  x: number;
  z: number;
  /** Seconds until the clump regrows; 0 means mature/cuttable. */
  regrowTimer: number;
}

export interface SiloState {
  built: boolean;
  corn: number;
  level: number;
  bank: number;
}

export interface DairyState {
  built: boolean;
  milk: number;
  level: number;
  bank: number;
  fillTimer: number;
}

export interface BuildingsState {
  barnBuilt: boolean;
  barnBank: number;
  scythe: boolean;
  bakery: boolean;
  bakeryBank: number;
  silo: SiloState;
  dairy: DairyState;
  cornfield: CornClumpState[];
}

export interface GameStats {
  eggsLaid: number;
  eggsCollected: number;
  eggsCooked: number;
  eggsSold: number;
  eggsShipped: number;
  truckTrips: number;
  coinsEarned: number;
  upgradesBought: number;
  customersServed: number;
  chickensLost: number;
  eggsRotten: number;
  eggsTrashed: number;
  /** Specialty goods (cornmeal, cornbread, milk, cheese, butter) spoiled. */
  goodsRotten: number;
  /** Specialty goods discarded for being spoiled. */
  goodsTrashed: number;
  customersExploded: number;
  cornHarvested: number;
  cornbreadBaked: number;
  milkCollected: number;
  cheeseMade: number;
  butterMade: number;
}

/**
 * Weasel raid lifecycle:
 * - `digging`: a dirt hole opens under a hen; the weasel surfaces from below.
 * - `grabbing`: the weasel clamps onto the hen and drags it down into the hole.
 * - `retreating`: the weasel ducks back underground and the hole closes.
 */
export type WeaselPhase = 'digging' | 'grabbing' | 'retreating';

export interface WeaselState {
  id: number;
  x: number;
  z: number;
  facing: number;
  phase: WeaselPhase;
  targetCoop: number;
  /** Seconds spent in the current burrow phase. */
  phaseTimer: number;
  /** Hen index inside the coop's yard that this weasel targets. */
  targetHen: number;
  /** Whether this raid already ate a hen (so it cannot eat twice). */
  ate: boolean;
}

export interface PurchaseDwellState {
  stationId: string;
  elapsed: number;
}

/**
 * Off-schedule egg buyer: a pickup truck drives in through the farm gate,
 * parks at the loading point and the worker can load a mixed (raw or cooked)
 * egg haul into its bed. When the bed is full it leaves and pays a reduced
 * per-egg rate. All positions are world coordinates.
 */
export interface PickupTruckState {
  phase: PickupTruckPhase;
  x: number;
  z: number;
  facing: number;
  /** Raw eggs currently loaded in the bed. */
  loadRaw: number;
  /** Cooked eggs currently loaded in the bed. */
  loadCooked: number;
  /** Seconds spent in the current phase (parked countdown). */
  phaseTimer: number;
  /** Seconds until the next truck arrives (while `away`). */
  nextArrivalTimer: number;
  /** Fractional timer for loading one egg at a time. */
  loadTimer: number;
}

import type { StatSnapshot } from './stats-history';

export interface GameState {
  version: 2;
  elapsed: number;
  coins: number;
  gameOver: boolean;
  /** Data-center block count (1–5). Persisted under the legacy `skyscraperLevel` key. */
  dataCenterLevel: number;
  cheats: {
    godMode: boolean;
    debugPaths: boolean;
    /** Locked clock phase from `WHATWEDOINTHESHADOWS` / `ITSHIGHNOON`, if any. */
    timeOverride: TimeOverride;
    /** Set by any cheat; disqualifies the save from achievement progress. */
    cheated: boolean;
  };
  rngState: number;
  upgrades: UpgradeLevels;
  automation: AutomationState;
  employees: Record<EmployeeId, EmployeeState>;
  purchaseBanks: Record<string, number>;
  purchaseDwell: PurchaseDwellState | null;
  loans: LoanState[];
  explosions: ExplosionState[];
  accounting: AccountingState;
  coops: CoopState[];
  weasels: WeaselState[];
  nextWeaselTimer: number;
  nextWeaselId: number;
  kitchen: KitchenState;
  market: MarketState;
  worker: WorkerState;
  buildings: BuildingsState;
  truck: PickupTruckState;
  stats: GameStats;
  /** Rolling one-hour history of the egg-funnel counters, one sample a minute. */
  statsHistory: StatSnapshot[];
}
