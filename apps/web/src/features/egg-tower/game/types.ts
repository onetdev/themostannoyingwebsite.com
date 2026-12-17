export interface Vec2 {
  x: number;
  z: number;
}

export interface GameInput {
  move: Vec2;
}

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

export interface CustomerState {
  id: number;
  colorIndex: number;
  demand: number;
  remaining: number;
  waiting: boolean;
}

export interface MarketState {
  x: number;
  z: number;
  customer: CustomerState;
  nextCustomerTimer: number;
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
  upgrades: UpgradeLevels;
  automation: AutomationState;
  coops: CoopState[];
  kitchen: KitchenState;
  market: MarketState;
  worker: WorkerState;
  stats: GameStats;
}
