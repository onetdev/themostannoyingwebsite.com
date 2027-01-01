export interface Vec2 {
  x: number;
  z: number;
}

import type { TimeOverride } from './clock/clock';

export type { TimeOverride } from './clock/clock';

export interface GameInput {
  move: Vec2;
}

export type ProductId =
  | 'rawEgg'
  | 'cookedEgg'
  | 'wheat'
  | 'flour'
  | 'bread'
  | 'milk'
  | 'cheese'
  | 'butter';

export type TransferTarget =
  | 'worker'
  | 'employee'
  | 'kitchen'
  | 'cold-cellar'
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
export type PickupTruckRouteLeg = 'approach' | 'overshoot' | 'reverse' | 'exit';
export type LoanOfferId = 'small' | 'medium' | 'large';

export interface CarState {
  x: number;
  direction: 1 | -1;
  speed: number;
  delay: number;
  colorIndex: number;
}

/** Transient ambient road traffic driven by `game/sim/traffic-lanes`. */
export interface TrafficState {
  cars: CarState[];
}

export interface RoadSpan {
  minX: number;
  maxX: number;
}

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

export interface UfoAbductedEvent {
  type: 'ufo-abducted';
  x: number;
  z: number;
  cowsLeft: number;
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

export interface PondFedEvent {
  type: 'pond-fed';
  /** World-space crumb origin at the pier end. */
  x: number;
  z: number;
  /** Number of crumbs scattered into the pond. */
  count: number;
}

export interface DayRolledEvent {
  type: 'day-rolled';
  /** The new in-game day number after the rollover. */
  day: number;
}

export type SimulationEvent =
  | EggTransferEvent
  | SaleEvent
  | LoanMilestoneEvent
  | WeaselAteEvent
  | UfoAbductedEvent
  | CustomerExplodedEvent
  | PurchaseCompleteEvent
  | PondFedEvent
  | TruckSoldEvent
  | TruckArrivedEvent
  | TruckDepartedEvent
  | DayRolledEvent;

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
}

export interface KitchenState {
  raw: number;
  cooked: number;
  rawRotten: number;
  cookedRotten: number;
  flourRotten: number;
  cookTimer: number;
  rawRotTimer: number;
  cookedRotTimer: number;
  // Bakery & dairy stocks and timers (defaults cover missing current-version fields).
  flour: number;
  bread: number;
  milk: number;
  milkRotten: number;
  cheese: number;
  butter: number;
  breadRotten: number;
  cheeseRotten: number;
  butterRotten: number;
  bakeTimer: number;
  churnTimer: number;
  millTimer: number;
  flourRotTimer: number;
  breadRotTimer: number;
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
  bread: number;
  milk: number;
  cheese: number;
  butter: number;
  breadRotten: number;
  milkRotten: number;
  cheeseRotten: number;
  butterRotten: number;
  breadRotTimer: number;
  milkRotTimer: number;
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
  carriedWheat: number;
  carriedMilk: number;
  target: Vec2 | null;
  /** Click-to-move waypoints from pathfinding; the last one is `target`. */
  path: Vec2[];
  isMoving: boolean;
  /** Seconds held near a mature wheat clump while hand-picking. */
  handPickTimer: number;
  /** Clump index currently being hand-picked, or -1. */
  handPickTarget: number;
}

export interface AutomationState {
  autoCollector: boolean;
  autoCook: boolean;
  marketRunner: boolean;
  autoTrash: boolean;
  feeder: boolean;
  cat: boolean;
  milkHand: boolean;
  shopkeeper: boolean;
  /** The silo-wheat harvester is a machine owned by the `harvester` upgrade track. */
  harvester: boolean;
}

export type EmployeeId =
  | 'autoCollector'
  | 'autoCook'
  | 'marketRunner'
  | 'autoTrash'
  | 'feeder'
  | 'cat'
  | 'milkHand'
  | 'shopkeeper'
  | 'harvester';
export type EmployeeGoal =
  | 'idle'
  | 'collect'
  | 'deliver-kitchen'
  | 'deliver-stand'
  | 'collect-rotten'
  | 'deliver-trash'
  | 'cut-wheat'
  | 'deliver-silo'
  | 'collect-milk'
  | 'deliver-barn'
  | 'feeder-chicken'
  | 'feeder-cattle'
  | 'load-silo'
  | 'feeder-deliver'
  | 'shop-stand'
  | 'cat-walk'
  | 'cat-sit'
  | 'cat-run'
  | 'cat-flee';

export type RottenSource = 'coop' | 'kitchen' | 'stand';

export interface EmployeeState {
  id: EmployeeId;
  x: number;
  z: number;
  facing: number;
  goal: EmployeeGoal;
  targetCoop: number;
  rottenSource: RottenSource | null;
  /** Target of the current route, or null when the employee is not routed. */
  destination: Vec2 | null;
  path: Vec2[];
  carriedRaw: number;
  carriedCooked: number;
  carriedRotten: number;
  carriedRotTimer: number;
  carriedWheat: number;
  carriedMilk: number;
  carriedSpecialty: { product: ProductId; count: number }[];
  wheatTarget: number;
  timer: number;
  /** Seconds left before an unreachable route may be planned again. */
  routeRetryTimer: number;
  /** Seconds spent standing still on an active path (stuck watchdog). */
  stuckTimer: number;
  /** Last position that counted as movement progress. */
  stuckX: number;
  stuckZ: number;
  /** True while the idle roam loop is active (paused or walking a leg). */
  roaming: boolean;
  /** True while the employee is walking an idle roam leg. */
  wandering: boolean;
  /** Seconds the cat keeps fleeing after the dog leaves the flee radius. */
  fleeTimer: number;
}

export type DogGoal = 'dog-walk' | 'dog-run' | 'dog-sit';

/** The purchased dog: a walkable-map roamer like the cat, owned by the dog house. */
export interface DogState {
  x: number;
  z: number;
  facing: number;
  goal: DogGoal;
  destination: Vec2 | null;
  path: Vec2[];
  timer: number;
}

export interface UpgradeLevels {
  kitchen: number;
  coldCellar: number;
  coop: number;
  silo: number;
  harvester: number;
  trash: number;
}

export interface LoanState {
  id: LoanOfferId;
  remaining: number;
  paid: number;
  milestonesReached: number;
}

export interface AccountingState {
  /** True once daily wages were unpaid on the last day rollover. */
  payrollUnpaid: boolean;
  /** Consecutive days ending with a negative wallet (3 ends the run). */
  negativeStreak: number;
  /** Cash earned since the last dawn rollover (sales, truck hauls). */
  incomeToday: number;
  /** Cash paid since the last dawn rollover (includes today's wages). */
  expenseToday: number;
}

export interface WheatClumpState {
  id: number;
  x: number;
  z: number;
  /** Seconds until the clump regrows; 0 means mature/cuttable. */
  regrowTimer: number;
}

export interface SiloState {
  built: boolean;
  wheat: number;
  level: number;
  bank: number;
}

export interface DairyState {
  built: boolean;
  cows: number;
  milk: number;
  level: number;
  bank: number;
  fillTimer: number;
}

export interface TrashState {
  level: number;
  units: number;
}

export interface BuildingsState {
  chickenArea: boolean;
  chickenBank: number;
  barnBuilt: boolean;
  barnBank: number;
  scythe: boolean;
  bakery: boolean;
  bakeryBank: number;
  coldCellar: boolean;
  silo: SiloState;
  /** Cattle area (legacy field name `dairy`; models keep the dairy filename). */
  dairy: DairyState;
  wellBuilt: boolean;
  dogHouseBuilt: boolean;
  /** One-time dog purchase; requires the dog house first. */
  dogBought: boolean;
  pierBuilt: boolean;
  /** Pond duck bought; the mallard only swims after purchase. */
  pondDuck: boolean;
  /** Pond fish school bought; feeding only has an effect once stocked. */
  pondFish: boolean;
  eggStorage1: boolean;
  eggStorage2: boolean;
  breadStorage1: boolean;
  breadStorage2: boolean;
  milkStorage1: boolean;
  milkStorage2: boolean;
  trash: TrashState;
  wheatField: WheatClumpState[];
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
  cowsLost: number;
  eggsRotten: number;
  eggsTrashed: number;
  /** Specialty goods (flour, bread, milk, cheese, butter) spoiled. */
  goodsRotten: number;
  /** Specialty goods discarded for being spoiled. */
  goodsTrashed: number;
  customersExploded: number;
  wheatHarvested: number;
  breadBaked: number;
  milkProduced: number;
  milkCollected: number;
  milkChurned: number;
  milkSold: number;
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

/**
 * Nightly UFO abduction lifecycle:
 * - `arriving`: the saucer glides in from off-island toward the cow slot.
 * - `beaming`: the blue beam is on and lifts the targeted cow.
 * - `leaving`: the saucer climbs away after the abduction (or a dawn abort).
 */
export type UfoPhase = 'arriving' | 'beaming' | 'leaving';

export interface UfoState {
  id: number;
  phase: UfoPhase;
  phaseTimer: number;
  /** World position of the targeted cow slot (the hover/beam point). */
  x: number;
  z: number;
  /** Cow slot index inside the cattle area (always the last active slot). */
  targetCow: number;
  /** Whether this visit already removed a cow. */
  abducted: boolean;
}

export interface PurchaseDwellState {
  stationId: string;
  elapsed: number;
}

/** Pond feeding spot: dwell counter while paying with wheat, plus cooldown. */
export interface PondFeedState {
  elapsed: number;
  cooldown: number;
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
  /** Current maneuver leg while arriving or leaving. */
  routeLeg: PickupTruckRouteLeg;
  /** Distance travelled along the active curve polyline (world units). */
  routeDistance: number;
}

import type { PurchaseLevels } from './purchases/registry';
import type { StatSnapshot } from './stats-history';

export interface GameState {
  version: 8;
  /** Monotonic simulated seconds, used for animations and stat sampling. */
  elapsed: number;
  /** Normalized day position 0..1 (0 midnight, .25 dawn, .5 noon, .75 dusk). */
  timeOfDay: number;
  /** In-game day counter, increments at dawn. */
  day: number;
  coins: number;
  gameOver: boolean;
  /** Data-center strip count (0–5): 4 building strips plus the AC strip. */
  dataCenterLevel: number;
  cheats: {
    godMode: boolean;
    debugPaths: boolean;
    /** Locked clock phase from `WHATWEDOINTHESHADOWS` / `ITSHIGHNOON`, if any. */
    timeOverride: TimeOverride;
    /** Wireframe-only rendering toggled by the `WIRED` cheat. */
    wireframe: boolean;
    /** Set by any cheat; disqualifies the save from achievement progress. */
    cheated: boolean;
  };
  rngState: number;
  /** Seeded island apron/vegetation layout; persists with the farm. */
  islandSeed: number;
  upgrades: UpgradeLevels;
  /** Canonical purchase levels (0 = unowned, 1 = built). */
  purchases: PurchaseLevels;
  automation: AutomationState;
  employees: Record<EmployeeId, EmployeeState>;
  purchaseBanks: Record<string, number>;
  purchaseDwell: PurchaseDwellState | null;
  /** Pond feeding spot state (dwell while paying with wheat, then cooldown). */
  pondFeed: PondFeedState;
  loans: LoanState[];
  explosions: ExplosionState[];
  accounting: AccountingState;
  coops: CoopState[];
  /** Purchased state of each street lamp post (all start unbuilt). */
  lamps: boolean[];
  /** Seconds remaining on the active 1-day marketing campaign (0 = inactive). */
  marketingRemaining: number;
  /** Remaining request-truck cooldown in seconds (0 = ready). */
  requestTruckCooldown: number;
  weasels: WeaselState[];
  /** The farm dog, active only after its one-time purchase. */
  dog: DogState;
  nextWeaselTimer: number;
  nextWeaselId: number;
  /** Active UFO visit, or null when none is in the sky. */
  ufo: UfoState | null;
  /** Seconds until the current night's UFO visit (invalidated per night). */
  nextUfoTimer: number;
  /** `day` whose night already rolled/skipped its UFO visit. */
  ufoNightDay: number;
  nextUfoId: number;
  kitchen: KitchenState;
  market: MarketState;
  worker: WorkerState;
  buildings: BuildingsState;
  truck: PickupTruckState;
  /** Ambient road traffic; simulated alongside the truck, reset on save/load. */
  traffic: TrafficState;
  stats: GameStats;
  /** Rolling one-hour history of the egg-funnel counters, one sample a minute. */
  statsHistory: StatSnapshot[];
  /** Number of sequential progression goals already claimed. */
  goalsCompleted: number;
}
