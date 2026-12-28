import {
  getInitialShortAudioState,
  isShortAudioMuted,
  isShortAutoplayBlocked,
  type ShortAudioEvent,
  type ShortAudioState,
  transitionShortAudioState,
} from './short-audio-machine';

describe('short audio state machine', () => {
  it('starts unmuted or muted depending on the sound preference', () => {
    expect(getInitialShortAudioState(true)).toBe('unmuted');
    expect(getInitialShortAudioState(false)).toBe('muted');
  });

  it('mutes and unmutes explicitly', () => {
    expect(transitionShortAudioState('unmuted', { type: 'MUTE' })).toBe(
      'muted',
    );
    expect(transitionShortAudioState('muted', { type: 'MUTE' })).toBe('muted');
    expect(transitionShortAudioState('blocked', { type: 'MUTE' })).toBe(
      'blocked',
    );
    expect(transitionShortAudioState('muted', { type: 'UNMUTE' })).toBe(
      'unmuted',
    );
    expect(transitionShortAudioState('blocked', { type: 'UNMUTE' })).toBe(
      'unmuted',
    );
  });

  it('disables sound without clearing an autoplay prompt', () => {
    expect(
      transitionShortAudioState('unmuted', { type: 'SOUND_DISABLED' }),
    ).toBe('muted');
    expect(
      transitionShortAudioState('blocked', { type: 'SOUND_DISABLED' }),
    ).toBe('blocked');
  });

  it('blocks on failed sound autoplay and clears the prompt afterwards', () => {
    expect(
      transitionShortAudioState('unmuted', { type: 'AUTOPLAY_BLOCKED' }),
    ).toBe('blocked');
    expect(
      transitionShortAudioState('blocked', { type: 'PLAY_SUCCEEDED' }),
    ).toBe('muted');
    expect(
      transitionShortAudioState('unmuted', { type: 'PLAY_SUCCEEDED' }),
    ).toBe('unmuted');
    expect(
      transitionShortAudioState('blocked', { type: 'ACTIVE_CLIP_CHANGED' }),
    ).toBe('muted');
  });

  it('derives muted and autoplay-blocked flags', () => {
    const states: ShortAudioState[] = ['unmuted', 'muted', 'blocked'];
    expect(states.map(isShortAudioMuted)).toEqual([false, true, true]);
    expect(states.map(isShortAutoplayBlocked)).toEqual([false, false, true]);
  });

  it('accepts every event from every state', () => {
    const states: ShortAudioState[] = ['unmuted', 'muted', 'blocked'];
    const events: ShortAudioEvent[] = [
      { type: 'MUTE' },
      { type: 'UNMUTE' },
      { type: 'SOUND_DISABLED' },
      { type: 'AUTOPLAY_BLOCKED' },
      { type: 'PLAY_SUCCEEDED' },
      { type: 'ACTIVE_CLIP_CHANGED' },
    ];

    for (const state of states) {
      for (const event of events) {
        expect(() => transitionShortAudioState(state, event)).not.toThrow();
      }
    }
  });
});
