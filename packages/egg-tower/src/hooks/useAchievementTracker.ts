'use client';

import { useCallback, useRef } from 'react';
import { sfx } from '#/audio';
import { economyConfig } from '#/config';
import { areAllLoansPaidOff, type GameState } from '#/game';
import { FULL_CREW_ORDER } from '#/game/progression';

import type { EggTowerAchievementEvent } from '#/types';

interface AchievementBaseline {
  eggsSold: number;
  customersServed: number;
  loanPaid: boolean;
  datacenterComplete: boolean;
  fullCrew: boolean;
}

function getAchievementBaseline(state: GameState): AchievementBaseline {
  return {
    eggsSold: state.stats.eggsSold,
    customersServed: state.stats.customersServed,
    loanPaid: areAllLoansPaidOff(state),
    datacenterComplete:
      state.purchases['data-center'] >= economyConfig.dataCenter.maxLevel,
    fullCrew: FULL_CREW_ORDER.every((id) => state.automation[id]),
  };
}

/**
 * Emits achievement deltas when the farm advances without having cheated.
 * Any cheat permanently disqualifies the save from achievement progress.
 */
function emitAchievementProgress(
  previous: AchievementBaseline,
  next: GameState,
  onAchievement?: (event: EggTowerAchievementEvent) => void,
): void {
  if (next.gameOver || next.cheats.cheated) {
    return;
  }
  const current = getAchievementBaseline(next);
  let unlocked = false;
  const eggsSold = current.eggsSold - previous.eggsSold;
  if (eggsSold > 0) {
    onAchievement?.({ kind: 'eggs-sold', amount: eggsSold });
  }
  const customersServed = current.customersServed - previous.customersServed;
  if (customersServed > 0) {
    onAchievement?.({
      kind: 'customers-served',
      amount: customersServed,
    });
  }
  if (current.loanPaid && !previous.loanPaid) {
    onAchievement?.({ kind: 'loan-paid' });
    unlocked = true;
  }
  if (current.datacenterComplete && !previous.datacenterComplete) {
    onAchievement?.({ kind: 'datacenter-complete' });
    unlocked = true;
  }
  if (current.fullCrew && !previous.fullCrew) {
    onAchievement?.({ kind: 'full-crew' });
    unlocked = true;
  }
  if (unlocked) {
    sfx.play('achievement-unlock');
  }
}

export interface AchievementTracker {
  /** Emits deltas against the stored baseline, then advances the baseline. */
  sync: (state: GameState) => void;
  /** Re-baselines without emitting (hydration, reset, external state). */
  reset: (state: GameState) => void;
}

export function useAchievementTracker(
  initialState: GameState,
  onAchievement?: (event: EggTowerAchievementEvent) => void,
): AchievementTracker {
  const baselineRef = useRef<AchievementBaseline>(
    getAchievementBaseline(initialState),
  );

  const sync = useCallback(
    (state: GameState) => {
      emitAchievementProgress(baselineRef.current, state, onAchievement);
      baselineRef.current = getAchievementBaseline(state);
    },
    [onAchievement],
  );

  const reset = useCallback((state: GameState) => {
    baselineRef.current = getAchievementBaseline(state);
  }, []);

  return { sync, reset };
}
