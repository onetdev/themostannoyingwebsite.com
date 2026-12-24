import {
  applyCheatCode,
  applyHesoyamCheat,
  applyIddqdCheat,
  applyMotherloadCheat,
  applyRedpillCheat,
  applyToobigtofailCheat,
  applyWiredCheat,
  HESOYAM_CHEAT_AMOUNT,
  isViewerCommand,
  MOTHERLOAD_CHEAT_AMOUNT,
} from './cheats';
import { DAY_LENGTH_SECONDS } from './clock';
import { createInitialState } from './sim/create-state';
import { stepMany } from './test-helpers';

describe('egg tower cheats', () => {
  it('adds $50,000 to the wallet without changing loans or earned stats', () => {
    const state = createInitialState();
    const next = applyMotherloadCheat(state);

    expect(next.coins).toBe(state.coins + MOTHERLOAD_CHEAT_AMOUNT);
    expect(next.loans).toEqual(state.loans);
    expect(next.stats).toEqual(state.stats);
  });

  it('clears a negative streak and unpaid flags once the wallet turns positive', () => {
    const state = createInitialState();
    const rough = {
      ...state,
      coins: -120,
      accounting: {
        ...state.accounting,
        payrollUnpaid: true,
        negativeStreak: 2,
      },
    };
    const next = applyMotherloadCheat(rough);

    expect(next.coins).toBe(rough.coins + MOTHERLOAD_CHEAT_AMOUNT);
    expect(next.accounting.negativeStreak).toBe(0);
    expect(next.accounting.payrollUnpaid).toBe(false);
  });

  it('hesoyam grants $250,000 without touching loans or earned stats', () => {
    const state = createInitialState();
    const next = applyHesoyamCheat(state);

    expect(next.coins).toBe(state.coins + HESOYAM_CHEAT_AMOUNT);
    expect(next.loans).toEqual(state.loans);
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
      current = stepMany(current, DAY_LENGTH_SECONDS);
    }
    expect(current.gameOver).toBe(false);
  });

  it('toobigtofail erases every stacked loan without touching wallet or stats', () => {
    const state = createInitialState();
    const indebted = {
      ...state,
      loans: [
        {
          id: 'small' as const,
          remaining: 400,
          paid: 600,
          milestonesReached: 2,
        },
        {
          id: 'medium' as const,
          remaining: 2_500,
          paid: 500,
          milestonesReached: 0,
        },
      ],
    };
    const next = applyToobigtofailCheat(indebted);
    expect(next.loans).toEqual([
      { id: 'small', remaining: 0, paid: 1_000, milestonesReached: 4 },
      { id: 'medium', remaining: 0, paid: 3_000, milestonesReached: 4 },
    ]);
    expect(next.coins).toBe(state.coins);
    expect(next.stats).toEqual(state.stats);
    expect(next.accounting).toEqual(state.accounting);
  });

  it('redpill toggles the debug overlay and marks the save as cheated', () => {
    const state = createInitialState();
    expect(state.cheats).toEqual({
      godMode: false,
      debugPaths: false,
      timeOverride: null,
      wireframe: false,
      cheated: false,
    });
    const on = applyRedpillCheat(state);
    expect(on.cheats.debugPaths).toBe(true);
    expect(on.cheats.cheated).toBe(true);
    const off = applyRedpillCheat(on);
    expect(off.cheats.debugPaths).toBe(false);
    expect(off.cheats.cheated).toBe(true);
  });

  it('wired toggles wireframe rendering and marks the save as cheated', () => {
    const state = createInitialState();
    const on = applyWiredCheat(state);
    expect(on.cheats.wireframe).toBe(true);
    expect(on.cheats.cheated).toBe(true);
    const off = applyWiredCheat(on);
    expect(off.cheats.wireframe).toBe(false);
    expect(off.cheats.cheated).toBe(true);
  });

  it('any cheat permanently marks the save as cheated', () => {
    const state = createInitialState();
    expect(applyMotherloadCheat(state).cheats.cheated).toBe(true);
    expect(applyHesoyamCheat(state).cheats.cheated).toBe(true);
    expect(applyIddqdCheat(state).cheats.cheated).toBe(true);
    expect(applyToobigtofailCheat(state).cheats.cheated).toBe(true);
    expect(applyRedpillCheat(state).cheats.cheated).toBe(true);
    expect(applyWiredCheat(state).cheats.cheated).toBe(true);
  });

  it('kaboomerang explodes leaving angry customers only', () => {
    const state = createInitialState();
    const base = state.market.customers[0];
    if (!base) throw new Error('expected a customer');
    const waiting = {
      ...base,
      id: 1,
      phase: 'waiting' as const,
      x: -3.4,
      z: 7.4,
    };
    const angryLeaving = {
      ...base,
      id: 2,
      phase: 'leaving' as const,
      leaveReason: 'angry' as const,
      served: false,
      x: -6,
      z: 7.4,
    };
    const happyLeaving = {
      ...base,
      id: 3,
      phase: 'leaving' as const,
      leaveReason: 'served' as const,
      served: true,
      x: -8,
      z: 7.4,
    };
    const loaded = {
      ...state,
      market: {
        ...state.market,
        customers: [waiting, angryLeaving, happyLeaving],
      },
    };
    const next = applyCheatCode(loaded, 'kaboomerang');
    expect(next.market.customers.map((customer) => customer.id)).toEqual([
      1, 3,
    ]);
    expect(next.explosions).toHaveLength(1);
    expect(next.explosions[0]).toMatchObject({ x: -6, z: 7.4 });
    expect(next.stats.customersExploded).toBe(1);
    expect(next.cheats.cheated).toBe(true);
    expect(next.coins).toBe(state.coins);
  });

  it('whatwedointheshadows toggles a midnight clock lock and marks the save cheated', () => {
    const state = createInitialState();
    const on = applyCheatCode(state, 'whatwedointheshadows');
    expect(on.cheats.timeOverride).toBe('midnight');
    expect(on.cheats.cheated).toBe(true);
    const off = applyCheatCode(on, 'whatwedointheshadows');
    expect(off.cheats.timeOverride).toBeNull();
    expect(off.cheats.cheated).toBe(true);
  });

  it('itshighnoon toggles a noon clock lock and switches away from midnight', () => {
    const state = createInitialState();
    const midnight = applyCheatCode(state, 'whatwedointheshadows');
    const noon = applyCheatCode(midnight, 'itshighnoon');
    expect(noon.cheats.timeOverride).toBe('noon');
    expect(noon.cheats.cheated).toBe(true);
    const switched = applyCheatCode(noon, 'whatwedointheshadows');
    expect(switched.cheats.timeOverride).toBe('midnight');
  });

  it('leaves the save untouched for the viewer-only showcase command', () => {
    const state = createInitialState();
    const next = applyCheatCode(state, 'youspinmeround');
    expect(next).toBe(state);
    expect(next.cheats.cheated).toBe(false);
    expect(isViewerCommand('youspinmeround')).toBe(true);
    expect(isViewerCommand('motherload')).toBe(false);
  });

  it('dispatches all codes through applyCheatCode', () => {
    const state = createInitialState();
    expect(applyCheatCode(state, 'hesoyam').coins).toBe(
      state.coins + HESOYAM_CHEAT_AMOUNT,
    );
    expect(applyCheatCode(state, 'iddqd').cheats.godMode).toBe(true);
    expect(applyCheatCode(state, 'wired').cheats.wireframe).toBe(true);
    expect(applyCheatCode(state, 'motherload').coins).toBe(
      state.coins + MOTHERLOAD_CHEAT_AMOUNT,
    );
    expect(
      applyCheatCode(state, 'toobigtofail').loans.some(
        (loan) => loan.remaining > 0,
      ),
    ).toBe(false);
    expect(applyCheatCode(state, 'redpill').cheats.debugPaths).toBe(true);
    expect(applyCheatCode(state, 'kaboomerang').cheats.cheated).toBe(true);
    expect(
      applyCheatCode(state, 'whatwedointheshadows').cheats.timeOverride,
    ).toBe('midnight');
    expect(applyCheatCode(state, 'itshighnoon').cheats.timeOverride).toBe(
      'noon',
    );
  });
});
