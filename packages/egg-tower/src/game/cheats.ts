import { LOAN_OFFERS } from './config';
import { roundCurrency } from './economy';
import type { GameState } from './types';

export const MOTHERLOAD_CHEAT_CODE = 'motherload';
export const MOTHERLOAD_CHEAT_AMOUNT = 50_000;
export const HESOYAM_CHEAT_CODE = 'hesoyam';
export const HESOYAM_CHEAT_AMOUNT = 250_000;
export const IDDQD_CHEAT_CODE = 'iddqd';
export const TOOBIGTOFAIL_CHEAT_CODE = 'toobigtofail';
export const REDPILL_CHEAT_CODE = 'redpill';
export const WIRED_CHEAT_CODE = 'wired';
export const KABOOMERANG_CHEAT_CODE = 'kaboomerang';
export const WHATWEDOINTHESHADOWS_CHEAT_CODE = 'whatwedointheshadows';
export const ITSHIGHNOON_CHEAT_CODE = 'itshighnoon';
/** Viewer-only command: opens the model showcase, never touches the save. */
export const YOUSPINMEROUND_CHEAT_CODE = 'youspinmeround';

export type CheatCode =
  | typeof MOTHERLOAD_CHEAT_CODE
  | typeof HESOYAM_CHEAT_CODE
  | typeof IDDQD_CHEAT_CODE
  | typeof TOOBIGTOFAIL_CHEAT_CODE
  | typeof REDPILL_CHEAT_CODE
  | typeof WIRED_CHEAT_CODE
  | typeof KABOOMERANG_CHEAT_CODE
  | typeof WHATWEDOINTHESHADOWS_CHEAT_CODE
  | typeof ITSHIGHNOON_CHEAT_CODE
  | typeof YOUSPINMEROUND_CHEAT_CODE;

export const CHEAT_CODES: readonly CheatCode[] = [
  MOTHERLOAD_CHEAT_CODE,
  HESOYAM_CHEAT_CODE,
  IDDQD_CHEAT_CODE,
  TOOBIGTOFAIL_CHEAT_CODE,
  REDPILL_CHEAT_CODE,
  WIRED_CHEAT_CODE,
  KABOOMERANG_CHEAT_CODE,
  WHATWEDOINTHESHADOWS_CHEAT_CODE,
  ITSHIGHNOON_CHEAT_CODE,
  YOUSPINMEROUND_CHEAT_CODE,
];

/** True for commands that only open a viewer and do not modify the game. */
export function isViewerCommand(code: CheatCode): boolean {
  return code === YOUSPINMEROUND_CHEAT_CODE;
}

function addCash(state: GameState, amount: number): GameState {
  const coins = roundCurrency(state.coins + amount);
  const isPositive = coins >= 0;
  return {
    ...state,
    coins,
    cheats: { ...state.cheats, cheated: true },
    accounting: isPositive
      ? {
          ...state.accounting,
          negativeStreak: 0,
          payrollUnpaid: false,
        }
      : state.accounting,
  };
}

/**
 * Grants cash without touching loan progress or earned-coin stats. A positive
 * wallet also settles any negative-day streak and clears unpaid flags.
 */
export function applyMotherloadCheat(state: GameState): GameState {
  return addCash(state, MOTHERLOAD_CHEAT_AMOUNT);
}

/** `HESOYAM` grants a large cash injection with the same accounting rules. */
export function applyHesoyamCheat(state: GameState): GameState {
  return addCash(state, HESOYAM_CHEAT_AMOUNT);
}

/** `IDDQD` toggles god mode (weasels cannot eat hens and a negative run never ends). */
export function applyIddqdCheat(state: GameState): GameState {
  return {
    ...state,
    cheats: {
      ...state.cheats,
      godMode: !state.cheats.godMode,
      cheated: true,
    },
  };
}

/** `REDPILL` toggles the walkable-area and AI pathway debug overlay. */
export function applyRedpillCheat(state: GameState): GameState {
  return {
    ...state,
    cheats: {
      ...state.cheats,
      debugPaths: !state.cheats.debugPaths,
      cheated: true,
    },
  };
}

/** `WIRED` toggles wireframe rendering: mesh edges only, no filled faces. */
export function applyWiredCheat(state: GameState): GameState {
  return {
    ...state,
    cheats: {
      ...state.cheats,
      wireframe: !state.cheats.wireframe,
      cheated: true,
    },
  };
}

/** `TOOBIGTOFAIL` erases every taken loan without granting cash. */
export function applyToobigtofailCheat(state: GameState): GameState {
  return {
    ...state,
    loans: state.loans.map((loan) => {
      const offer = LOAN_OFFERS[loan.id];
      return {
        ...loan,
        remaining: 0,
        paid: offer.principal,
        milestonesReached: offer.milestones.length,
      };
    }),
    cheats: { ...state.cheats, cheated: true },
  };
}

/**
 * `KABOOMERANG` instantly explodes every mad customer who already gave up
 * waiting and is walking home angry. No reward, no penalty.
 */
export function applyKaboomerangCheat(state: GameState): GameState {
  const isMad = (customer: GameState['market']['customers'][number]) =>
    customer.phase === 'leaving' && customer.leaveReason === 'angry';
  // Waiting customers whose anger has boiled over explode too, even before
  // the simulation flips them to leaving on the next tick.
  const exploded = state.market.customers.filter(
    (customer) => isMad(customer) || customer.anger >= 1,
  );
  if (exploded.length === 0) {
    return { ...state, cheats: { ...state.cheats, cheated: true } };
  }
  let nextExplosionId =
    state.explosions.reduce(
      (max, explosion) => Math.max(max, explosion.id),
      0,
    ) + 1;
  const explosions = exploded.map((customer) => ({
    id: nextExplosionId++,
    x: customer.x,
    z: customer.z,
    startedAt: state.elapsed,
  }));
  return {
    ...state,
    market: {
      ...state.market,
      customers: state.market.customers.filter(
        (customer) => !isMad(customer) && customer.anger < 1,
      ),
    },
    explosions: [...state.explosions, ...explosions].slice(-24),
    stats: {
      ...state.stats,
      customersExploded: state.stats.customersExploded + exploded.length,
    },
    cheats: { ...state.cheats, cheated: true },
  };
}

/** `WHATWEDOINTHESHADOWS` toggles a locked-at-midnight clock. */
export function applyMidnightCheat(state: GameState): GameState {
  const timeOverride =
    state.cheats.timeOverride === 'midnight' ? null : 'midnight';
  return {
    ...state,
    cheats: { ...state.cheats, timeOverride, cheated: true },
  };
}

/** `ITSHIGHNOON` toggles a locked-at-noon clock. */
export function applyNoonCheat(state: GameState): GameState {
  const timeOverride = state.cheats.timeOverride === 'noon' ? null : 'noon';
  return {
    ...state,
    cheats: { ...state.cheats, timeOverride, cheated: true },
  };
}

export function applyCheatCode(state: GameState, code: CheatCode): GameState {
  switch (code) {
    case MOTHERLOAD_CHEAT_CODE:
      return applyMotherloadCheat(state);
    case HESOYAM_CHEAT_CODE:
      return applyHesoyamCheat(state);
    case IDDQD_CHEAT_CODE:
      return applyIddqdCheat(state);
    case TOOBIGTOFAIL_CHEAT_CODE:
      return applyToobigtofailCheat(state);
    case REDPILL_CHEAT_CODE:
      return applyRedpillCheat(state);
    case WIRED_CHEAT_CODE:
      return applyWiredCheat(state);
    case KABOOMERANG_CHEAT_CODE:
      return applyKaboomerangCheat(state);
    case WHATWEDOINTHESHADOWS_CHEAT_CODE:
      return applyMidnightCheat(state);
    case ITSHIGHNOON_CHEAT_CODE:
      return applyNoonCheat(state);
    case YOUSPINMEROUND_CHEAT_CODE:
      // Viewer command: the shell toggles the showcase; state is untouched.
      return state;
    default:
      return state;
  }
}
