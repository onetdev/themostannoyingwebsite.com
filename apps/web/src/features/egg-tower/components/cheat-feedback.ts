import type { SfxEvent } from '../audio';
import type { CheatCode, GameState } from '../game';

export interface CheatFeedback {
  sound: SfxEvent;
  variant?: number;
  /** Translation key under the `eggTower` namespace for the announcement. */
  messageKey: string;
}

type Cheats = Pick<GameState, 'cheats'>;

function toggleFeedback(
  sound: SfxEvent,
  active: boolean,
  onKey: string,
  offKey: string,
): CheatFeedback {
  return {
    sound,
    variant: active ? 1 : 0,
    messageKey: active ? onKey : offKey,
  };
}

const STATIC_FEEDBACK: Partial<Record<CheatCode, CheatFeedback>> = {
  hesoyam: { sound: 'cheat-cash', messageKey: 'announcements.cheatHesoyam' },
  toobigtofail: {
    sound: 'cheat-toobigtofail',
    messageKey: 'announcements.cheatToobigtofail',
  },
  kaboomerang: {
    sound: 'cheat-kaboomerang',
    messageKey: 'announcements.cheatKaboomerang',
  },
};

/**
 * Maps a typed cheat code to the sound + announcement it should produce.
 * Pure (no React/sfx) so the shell's cheat handler stays a thin dispatcher.
 * Viewer-only commands (`youspinmeround`) are handled by the caller before
 * this lookup.
 */
export function getCheatFeedback(
  code: CheatCode,
  state: Cheats,
): CheatFeedback {
  const fixed = STATIC_FEEDBACK[code];
  if (fixed) {
    return fixed;
  }
  switch (code) {
    case 'iddqd':
      return toggleFeedback(
        'cheat-god',
        state.cheats.godMode,
        'announcements.cheatIddqd',
        'announcements.cheatIddqd',
      );
    case 'redpill':
      return toggleFeedback(
        'cheat-redpill',
        state.cheats.debugPaths,
        'announcements.cheatRedpillOn',
        'announcements.cheatRedpillOff',
      );
    case 'wired':
      return toggleFeedback(
        'cheat-redpill',
        state.cheats.wireframe,
        'announcements.cheatWiredOn',
        'announcements.cheatWiredOff',
      );
    case 'whatwedointheshadows':
      return toggleFeedback(
        'cheat-midnight',
        state.cheats.timeOverride === 'midnight',
        'announcements.cheatMidnightOn',
        'announcements.cheatMidnightOff',
      );
    case 'itshighnoon':
      return toggleFeedback(
        'cheat-noon',
        state.cheats.timeOverride === 'noon',
        'announcements.cheatNoonOn',
        'announcements.cheatNoonOff',
      );
    default:
      return {
        sound: 'cheat-cash',
        messageKey: 'announcements.cheatMotherload',
      };
  }
}
