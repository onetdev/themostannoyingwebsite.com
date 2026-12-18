export interface Vec2 {
  x: number;
  z: number;
}

export interface GameInput {
  move: Vec2;
}

export type TransferTarget = 'worker' | 'kitchen' | 'stand' | 'market';

export interface EggTransferEvent {
  type: 'egg-transfer';
  from: Vec2;
  to: Vec2;
  toTarget: TransferTarget;
  count: number;
  cooked: boolean;
}

export type SimulationEvent = EggTransferEvent;

export interface CoopState {
  id: string;
  x: number;
  z: number;
  unlocked: boolean;
  eggs: number;
  layTimer: number;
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
  collectorTimer: number;
  runnerTimer: number;
}

export interface UpgradeLevels {
  coop: number;
  worker: number;
  market: number;
  kitchen: number;
  queue: number;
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
  version: 1;
  elapsed: number;
  coins: number;
  rngState: number;
  upgrades: UpgradeLevels;
  automation: AutomationState;
  coops: CoopState[];
  kitchen: KitchenState;
  market: MarketState;
  worker: WorkerState;
  stats: GameStats;
}
