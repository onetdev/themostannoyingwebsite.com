export interface Vec2 {
  x: number;
  z: number;
}

export interface GameInput {
  move: Vec2;
}

export type TransferTarget =
  'worker' | 'employee' | 'kitchen' | 'stand' | 'market';

export interface EggTransferEvent {
  type: 'egg-transfer';
  from: Vec2;
  to: Vec2;
  toTarget: TransferTarget;
  count: number;
  cooked: boolean;
}

export interface SaleEvent {
  type: 'sale';
  gross: number;
  wallet: number;
  garnish: number;
  x: number;
  z: number;
}

export type LoanMilestoneId = 'coopYard' | 'pond' | 'barn' | 'land';

export interface LoanMilestoneEvent {
  type: 'loan-milestone';
  milestoneId: LoanMilestoneId;
  remaining: number;
}

export type SimulationEvent = EggTransferEvent | SaleEvent | LoanMilestoneEvent;

export interface CoopState {
  id: string;
  x: number;
  z: number;
  unlocked: boolean;
  hens: number;
  eggs: number;
  layTimer: number;
  bank: number;
}

export interface KitchenState {
  raw: number;
  cooked: number;
  cookTimer: number;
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
  anger: number;
  patience: number;
  isStar: boolean;
  served: boolean;
  leaveReason: CustomerLeaveReason;
}

export interface QueueStandState {
  raw: number;
  cooked: number;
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
  target: Vec2 | null;
  isMoving: boolean;
}

export interface AutomationState {
  autoCollector: boolean;
  autoCook: boolean;
  marketRunner: boolean;
}

export type EmployeeId = 'autoCollector' | 'autoCook' | 'marketRunner';
export type EmployeeGoal =
  'idle' | 'collect' | 'deliver-kitchen' | 'deliver-stand' | 'deliver-market';

export interface EmployeeState {
  id: EmployeeId;
  x: number;
  z: number;
  facing: number;
  goal: EmployeeGoal;
  targetCoop: number;
  path: Vec2[];
  carriedRaw: number;
  carriedCooked: number;
  timer: number;
}

export interface UpgradeLevels {
  coop: number;
  worker: number;
  market: number;
  kitchen: number;
  queue: number;
}

export interface LoanState {
  remaining: number;
  paid: number;
  milestonesReached: number;
}

export interface AccountingState {
  timer: number;
  feedUnpaid: boolean;
  payrollUnpaid: boolean;
  /** Consecutive daily charges the wallet could not cover (2 ends the run). */
  missedPayments: number;
}

export interface GameStats {
  eggsLaid: number;
  eggsCollected: number;
  eggsCooked: number;
  eggsSold: number;
  coinsEarned: number;
  upgradesBought: number;
  customersServed: number;
}

export interface GameState {
  version: 2;
  elapsed: number;
  coins: number;
  gameOver: boolean;
  rngState: number;
  upgrades: UpgradeLevels;
  automation: AutomationState;
  employees: Record<EmployeeId, EmployeeState>;
  purchaseBanks: Record<string, number>;
  loan: LoanState;
  accounting: AccountingState;
  coops: CoopState[];
  kitchen: KitchenState;
  market: MarketState;
  worker: WorkerState;
  stats: GameStats;
}
