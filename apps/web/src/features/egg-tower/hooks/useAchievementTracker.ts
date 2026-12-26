'use client';

import { useCallback, useRef } from 'react';
import { emit } from '@/platform/events/event-bus';
import { sfx } from '../audio';
import {
  areAllLoansPaidOff,
  DATA_CENTER_MAX_LEVEL,
  FULL_CREW_ORDER,
  type GameState,
} from '../game';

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
    datacenterComplete: state.dataCenterLevel >= DATA_CENTER_MAX_LEVEL,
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
): void {
  if (next.gameOver || next.cheats.cheated) {
    return;
  }
  const current = getAchievementBaseline(next);
  let unlocked = false;
  const eggsSold = current.eggsSold - previous.eggsSold;
  if (eggsSold > 0) {
    emit('egg-tower:achievement', { kind: 'eggs-sold', amount: eggsSold });
  }
  const customersServed = current.customersServed - previous.customersServed;
  if (customersServed > 0) {
    emit('egg-tower:achievement', {
      kind: 'customers-served',
      amount: customersServed,
    });
  }
  if (current.loanPaid && !previous.loanPaid) {
    emit('egg-tower:achievement', { kind: 'loan-paid' });
    unlocked = true;
  }
  if (current.datacenterComplete && !previous.datacenterComplete) {
    emit('egg-tower:achievement', { kind: 'datacenter-complete' });
    unlocked = true;
  }
  if (current.fullCrew && !previous.fullCrew) {
    emit('egg-tower:achievement', { kind: 'full-crew' });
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
): AchievementTracker {
  const baselineRef = useRef<AchievementBaseline>(
    getAchievementBaseline(initialState),
  );

  const sync = useCallback((state: GameState) => {
    emitAchievementProgress(baselineRef.current, state);
    baselineRef.current = getAchievementBaseline(state);
  }, []);

  const reset = useCallback((state: GameState) => {
    baselineRef.current = getAchievementBaseline(state);
  }, []);

  return { sync, reset };
}
