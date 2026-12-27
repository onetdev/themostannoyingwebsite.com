import { createInitialState } from '../game';
import { getCheatFeedback } from './cheat-feedback';

describe('getCheatFeedback', () => {
  it('maps static cheats to their sound and announcement', () => {
    const state = createInitialState();
    expect(getCheatFeedback('hesoyam', state)).toEqual({
      sound: 'cheat-cash',
      messageKey: 'announcements.cheatHesoyam',
    });
    expect(getCheatFeedback('kaboomerang', state).sound).toBe(
      'cheat-kaboomerang',
    );
  });

  it('uses the post-cheat toggle state for on/off messages', () => {
    const base = createInitialState();
    const withRedpill = {
      ...base,
      cheats: { ...base.cheats, debugPaths: true },
    };
    expect(getCheatFeedback('redpill', withRedpill)).toEqual({
      sound: 'cheat-redpill',
      variant: 1,
      messageKey: 'announcements.cheatRedpillOn',
    });
    expect(getCheatFeedback('redpill', base)).toMatchObject({
      variant: 0,
      messageKey: 'announcements.cheatRedpillOff',
    });

    const midnight = {
      ...base,
      cheats: { ...base.cheats, timeOverride: 'midnight' as const },
    };
    expect(getCheatFeedback('whatwedointheshadows', midnight)).toEqual({
      sound: 'cheat-midnight',
      variant: 1,
      messageKey: 'announcements.cheatMidnightOn',
    });
  });

  it('falls back to the cash sound for unknown/default codes', () => {
    expect(getCheatFeedback('motherload', createInitialState())).toEqual({
      sound: 'cheat-cash',
      messageKey: 'announcements.cheatMotherload',
    });
  });
});
