/**
 * Explicit audio state machine for the short player.
 *
 * `unmuted` — sound on.
 * `muted` — user muted, or sound disabled; no unmute prompt.
 * `blocked` — the browser blocked sound-on autoplay; muted with an unmute
 * prompt. Playing muted does not clear the prompt until the next clip or an
 * explicit unmute.
 */
export type ShortAudioState = 'unmuted' | 'muted' | 'blocked';

export type ShortAudioEvent =
  | { type: 'MUTE' }
  | { type: 'UNMUTE' }
  | { type: 'SOUND_DISABLED' }
  | { type: 'AUTOPLAY_BLOCKED' }
  | { type: 'PLAY_SUCCEEDED' }
  | { type: 'ACTIVE_CLIP_CHANGED' };

export function getInitialShortAudioState(
  enableSound: boolean,
): ShortAudioState {
  return enableSound ? 'unmuted' : 'muted';
}

export function transitionShortAudioState(
  state: ShortAudioState,
  event: ShortAudioEvent,
): ShortAudioState {
  switch (event.type) {
    case 'MUTE':
      return state === 'unmuted' ? 'muted' : state;
    case 'UNMUTE':
      return 'unmuted';
    case 'SOUND_DISABLED':
      return state === 'blocked' ? 'blocked' : 'muted';
    case 'AUTOPLAY_BLOCKED':
      return 'blocked';
    case 'PLAY_SUCCEEDED':
    case 'ACTIVE_CLIP_CHANGED':
      return state === 'blocked' ? 'muted' : state;
  }
}

export const isShortAudioMuted = (state: ShortAudioState): boolean =>
  state !== 'unmuted';

export const isShortAutoplayBlocked = (state: ShortAudioState): boolean =>
  state === 'blocked';
