import { economyConfig } from '#/config';
import type { GameState, PurchaseId, SaleEvent, SimulationEvent } from '#/game';
import type { SfxEvent } from './sfx/types';
import { sfx } from './sfx-runtime';

const THROTTLE_SECONDS = 0.45;

interface SfxDirectorState {
  lastPlayed: Partial<Record<string, number>>;
  noWheatActive: boolean;
}

type SfxSink = (event: SfxEvent, variant?: number) => void;
type SfxClock = () => number;

function defaultSink(event: SfxEvent, variant?: number): void {
  sfx.play(event, variant);
}

function defaultClock(): number {
  if (typeof performance === 'undefined') {
    return 0;
  }
  return performance.now() / 1000;
}

/** Per-node sound for a completed purchase track (level reached in `event.level`). */
const PURCHASE_SFX: Partial<Record<PurchaseId, SfxEvent>> = {
  barn: 'barn-build',
  kitchen: 'purchase-complete',
  scythe: 'scythe-bought',
  silo: 'silo-unlock',
  harvester: 'purchase-complete',
  bakery: 'bakery-unlock',
  'cattle-area': 'dairy-unlock',
  'cold-cellar': 'purchase-complete',
  'chicken-area': 'purchase-complete',
  'egg-storage': 'purchase-complete',
  'bread-storage': 'purchase-complete',
  'milk-storage': 'purchase-complete',
  well: 'well-built',
  pier: 'barn-build',
  duck: 'duck-bought',
  fish: 'fish-bought',
  'dog-house': 'purchase-complete',
  dog: 'purchase-complete',
  trash: 'trash-upgrade',
  'data-center': 'datacenter-block-built',
};

/** Sounds for pads that are actions or hires rather than purchase tracks. */
function actionSfx(
  event: Extract<SimulationEvent, { type: 'purchase-complete' }>,
): SfxEvent {
  switch (event.kind) {
    case 'coop-hen':
      return 'hen-bought';
    case 'automation':
      return 'employee-hired';
    case 'request-truck':
      return 'request-truck';
    default:
      return 'purchase-complete';
  }
}

/** Maps a completed purchase event to its sound. */
export function purchaseSfx(
  event: Extract<SimulationEvent, { type: 'purchase-complete' }>,
  state: GameState,
): SfxEvent {
  if (event.purchaseId) {
    if (
      event.purchaseId === 'data-center' &&
      state.purchases['data-center'] >= economyConfig.dataCenter.maxLevel
    ) {
      return 'datacenter-complete';
    }
    return PURCHASE_SFX[event.purchaseId] ?? 'purchase-complete';
  }
  return actionSfx(event);
}

function saleSfx(event: SaleEvent): SfxEvent {
  return event.isStar ? 'star-sale' : 'sale';
}

function transferSfx(
  event: Extract<SimulationEvent, { type: 'egg-transfer' }>,
): SfxEvent | null {
  if (event.toTarget === 'silo') {
    return 'silo-deposit';
  }
  if (event.toTarget === 'trash') {
    return 'trash-dump';
  }
  if (event.toTarget === 'truck') {
    return 'truck-load';
  }
  if (event.product === 'wheat') {
    return 'wheat-cut';
  }
  if (event.product === 'milk') {
    return event.toTarget === 'kitchen' ? 'egg-transfer' : 'milk-collect';
  }
  if (event.toTarget === 'worker' || event.toTarget === 'employee') {
    return 'egg-collect';
  }
  if (event.toTarget === 'kitchen' || event.toTarget === 'stand') {
    return 'egg-transfer';
  }
  if (event.toTarget === 'market') {
    return 'egg-transfer';
  }
  return null;
}

/** Ambient stat-delta sounds keyed by the stat that advanced. */
const STAT_SFX: ReadonlyArray<readonly [keyof GameState['stats'], SfxEvent]> = [
  ['eggsLaid', 'egg-lay'],
  ['eggsCooked', 'kitchen-cook'],
  ['breadBaked', 'bakery-bake'],
  ['cheeseMade', 'dairy-churn'],
  ['butterMade', 'dairy-churn'],
  ['eggsRotten', 'egg-rot'],
];

/**
 * Turns simulation events and state deltas into SFX calls, throttling repeated
 * ambient sounds (laying, cooking, rot) so busy ticks never spam the mixer.
 */
export class SfxDirector {
  private state: SfxDirectorState = {
    lastPlayed: {},
    noWheatActive: false,
  };

  private readonly sink: SfxSink;
  private readonly clock: SfxClock;

  constructor(sink: SfxSink = defaultSink, clock: SfxClock = defaultClock) {
    this.sink = sink;
    this.clock = clock;
  }

  private throttle(key: string, event: SfxEvent): void {
    const now = this.clock();
    const last = this.state.lastPlayed[key] ?? -Infinity;
    if (now - last < THROTTLE_SECONDS) {
      return;
    }
    this.state.lastPlayed[key] = now;
    this.sink(event);
  }

  private playEvent(next: GameState, event: SimulationEvent): void {
    if (event.type === 'sale') {
      this.sink(saleSfx(event));
      return;
    }
    if (event.type === 'egg-transfer') {
      const sound = transferSfx(event);
      if (sound) {
        this.sink(sound);
      }
      return;
    }
    if (event.type === 'purchase-complete') {
      this.sink(purchaseSfx(event, next));
      return;
    }
    if (event.type === 'weasel-ate') {
      this.sink('weasel-eat');
      this.sink('hen-lost');
      return;
    }
    if (event.type === 'ufo-abducted') {
      this.sink('ufo-abduct');
      return;
    }
    if (event.type === 'pond-fed') {
      this.sink('fish-feed');
      return;
    }
    if (event.type === 'truck-arrived') {
      this.sink('truck-arrive');
      return;
    }
    if (event.type === 'truck-departed') {
      this.sink('truck-leave');
      return;
    }
    if (event.type === 'truck-sold') {
      this.sink('truck-sale');
      return;
    }
    if (event.type === 'loan-milestone') {
      this.sink('achievement-unlock');
    }
  }

  private playStateDeltas(prev: GameState, next: GameState): void {
    for (const [stat, sound] of STAT_SFX) {
      if (next.stats[stat] > prev.stats[stat]) {
        this.throttle(sound, sound);
      }
    }
    if (next.weasels.length > prev.weasels.length) {
      this.sink('weasel-alert');
    }
    if (next.ufo && !prev.ufo) {
      this.sink('ufo-arrive');
    }
    const dayRolled = next.day > prev.day;
    if (dayRolled) {
      if (next.accounting.payrollUnpaid && !prev.accounting.payrollUnpaid) {
        this.sink('payroll-unpaid');
      }
      this.sink('day-charge');
    }
    this.playTransitionDeltas(prev, next);
  }

  private playTransitionDeltas(prev: GameState, next: GameState): void {
    if (next.gameOver && !prev.gameOver) {
      this.sink('game-over');
    }
    const isAngryLeaving = (
      customer: GameState['market']['customers'][number],
    ) => customer.phase === 'leaving' && customer.leaveReason === 'angry';
    if (
      next.market.customers.some(isAngryLeaving) &&
      !prev.market.customers.some(isAngryLeaving)
    ) {
      this.sink('customer-angry');
    }
    const isServedLeaving = (
      customer: GameState['market']['customers'][number],
    ) => customer.phase === 'leaving' && customer.leaveReason === 'served';
    if (
      next.market.customers.some(isServedLeaving) &&
      !prev.market.customers.some(isServedLeaving)
    ) {
      this.sink('customer-leaves');
    }
    const hasLayingHens = next.coops.some(
      (coop) => coop.unlocked && coop.hens > 0,
    );
    const noWheatNow = next.buildings.silo.wheat <= 0.01 && hasLayingHens;
    if (noWheatNow && !this.state.noWheatActive) {
      // First transition into an empty silo alerts once per episode.
      this.sink('no-wheat-alert');
    }
    this.state.noWheatActive = noWheatNow;
  }

  /** Feed one simulation tick's events and state snapshots. */
  public process(
    previous: GameState,
    next: GameState,
    events: readonly SimulationEvent[] = [],
  ): void {
    for (const event of events) {
      this.playEvent(next, event);
    }
    this.playStateDeltas(previous, next);
  }

  /** Resets internal transition tracking (used by tests and resets). */
  public reset(): void {
    this.state = {
      lastPlayed: {},
      noWheatActive: false,
    };
  }
}
