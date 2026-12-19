import { LOAN_MILESTONES, LOAN_PRINCIPAL } from './config';
import { roundCurrency } from './economy';
import type { GameState } from './types';

export const MOTHERLOAD_CHEAT_CODE = 'motherload';
export const MOTHERLOAD_CHEAT_AMOUNT = 50_000;
export const HESOYAM_CHEAT_CODE = 'hesoyam';
export const HESOYAM_CHEAT_AMOUNT = 250_000;
export const IDDQD_CHEAT_CODE = 'iddqd';
export const TOOBIGTOFAIL_CHEAT_CODE = 'toobigtofail';
export const REDPILL_CHEAT_CODE = 'redpill';

export type CheatCode =
  | typeof MOTHERLOAD_CHEAT_CODE
  | typeof HESOYAM_CHEAT_CODE
  | typeof IDDQD_CHEAT_CODE
  | typeof TOOBIGTOFAIL_CHEAT_CODE
  | typeof REDPILL_CHEAT_CODE;

export const CHEAT_CODES: readonly CheatCode[] = [
  MOTHERLOAD_CHEAT_CODE,
  HESOYAM_CHEAT_CODE,
  IDDQD_CHEAT_CODE,
  TOOBIGTOFAIL_CHEAT_CODE,
  REDPILL_CHEAT_CODE,
];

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
          feedUnpaid: false,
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

/** `TOOBIGTOFAIL` erases the remaining loan without granting cash. */
export function applyToobigtofailCheat(state: GameState): GameState {
  return {
    ...state,
    loan: {
      remaining: 0,
      paid: LOAN_PRINCIPAL,
      milestonesReached: LOAN_MILESTONES.length,
    },
    cheats: { ...state.cheats, cheated: true },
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
    default:
      return state;
  }
}
