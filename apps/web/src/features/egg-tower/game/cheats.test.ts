import {
  applyCheatCode,
  applyHesoyamCheat,
  applyIddqdCheat,
  applyMotherloadCheat,
  applyRedpillCheat,
  applyToobigtofailCheat,
  HESOYAM_CHEAT_AMOUNT,
  MOTHERLOAD_CHEAT_AMOUNT,
} from './cheats';
import { DAY_SECONDS } from './config';
import { createInitialState } from './create-state';
import { stepMany } from './test-helpers';

describe('egg tower cheats', () => {
  it('adds $50,000 to the wallet without changing loan or earned stats', () => {
    const state = createInitialState();
    const next = applyMotherloadCheat(state);

    expect(next.coins).toBe(MOTHERLOAD_CHEAT_AMOUNT);
    expect(next.loan).toEqual(state.loan);
    expect(next.stats).toEqual(state.stats);
  });

  it('clears a negative streak and unpaid flags once the wallet turns positive', () => {
    const state = createInitialState();
    const rough = {
      ...state,
      coins: -120,
      accounting: {
        timer: 0,
        feedUnpaid: true,
        payrollUnpaid: true,
        negativeStreak: 2,
      },
    };
    const next = applyMotherloadCheat(rough);

    expect(next.coins).toBe(MOTHERLOAD_CHEAT_AMOUNT - 120);
    expect(next.accounting.negativeStreak).toBe(0);
    expect(next.accounting.feedUnpaid).toBe(false);
    expect(next.accounting.payrollUnpaid).toBe(false);
  });

  it('hesoyam grants $250,000 without touching loan or earned stats', () => {
    const state = createInitialState();
    const next = applyHesoyamCheat(state);

    expect(next.coins).toBe(HESOYAM_CHEAT_AMOUNT);
    expect(next.loan).toEqual(state.loan);
    expect(next.stats).toEqual(state.stats);
  });

  it('iddqd toggles god mode on and off', () => {
    const state = createInitialState();
    expect(state.cheats.godMode).toBe(false);
    const on = applyIddqdCheat(state);
    expect(on.cheats.godMode).toBe(true);
    const off = applyIddqdCheat(on);
    expect(off.cheats.godMode).toBe(false);
  });

  it('keeps weasels from eating hens and blocks game over while god mode is on', () => {
    const state = createInitialState();
    const god = applyIddqdCheat({
      ...state,
      nextWeaselTimer: 0.1,
      automation: { ...state.automation, autoCook: true },
    });
    const afterRaids = stepMany(god, 40);
    expect(afterRaids.stats.chickensLost).toBe(0);
    expect(afterRaids.coops[0]?.hens).toBe(state.coops[0]?.hens);

    let current = god;
    for (let day = 0; day < 4; day += 1) {
      current = stepMany(current, DAY_SECONDS);
    }
    expect(current.gameOver).toBe(false);
  });

  it('toobigtofail erases the loan without touching wallet or stats', () => {
    const state = createInitialState();
    const next = applyToobigtofailCheat(state);
    expect(next.loan).toEqual({
      remaining: 0,
      paid: 3000,
      milestonesReached: 4,
    });
    expect(next.coins).toBe(state.coins);
    expect(next.stats).toEqual(state.stats);
    expect(next.accounting).toEqual(state.accounting);
  });

  it('redpill toggles the debug overlay and marks the save as cheated', () => {
    const state = createInitialState();
    expect(state.cheats).toEqual({
      godMode: false,
      debugPaths: false,
      cheated: false,
    });
    const on = applyRedpillCheat(state);
    expect(on.cheats.debugPaths).toBe(true);
    expect(on.cheats.cheated).toBe(true);
    const off = applyRedpillCheat(on);
    expect(off.cheats.debugPaths).toBe(false);
    expect(off.cheats.cheated).toBe(true);
  });

  it('any cheat permanently marks the save as cheated', () => {
    const state = createInitialState();
    expect(applyMotherloadCheat(state).cheats.cheated).toBe(true);
    expect(applyHesoyamCheat(state).cheats.cheated).toBe(true);
    expect(applyIddqdCheat(state).cheats.cheated).toBe(true);
    expect(applyToobigtofailCheat(state).cheats.cheated).toBe(true);
    expect(applyRedpillCheat(state).cheats.cheated).toBe(true);
  });

  it('dispatches all codes through applyCheatCode', () => {
    const state = createInitialState();
    expect(applyCheatCode(state, 'hesoyam').coins).toBe(HESOYAM_CHEAT_AMOUNT);
    expect(applyCheatCode(state, 'iddqd').cheats.godMode).toBe(true);
    expect(applyCheatCode(state, 'motherload').coins).toBe(
      MOTHERLOAD_CHEAT_AMOUNT,
    );
    expect(applyCheatCode(state, 'toobigtofail').loan.remaining).toBe(0);
    expect(applyCheatCode(state, 'redpill').cheats.debugPaths).toBe(true);
  });
});
