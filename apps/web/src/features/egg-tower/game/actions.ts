import { resolveWorkerPositionForState } from './collision';
import {
  AUTOMATION_DEFINITIONS,
  type AutomationId,
  EGG_TOWER_MAX_UPGRADE_LEVEL,
  getAutomationRequirementProgress,
  getDerivedStats,
  getUpgradeCost,
  type UpgradeId,
} from './config';
import type { GameState, Vec2 } from './types';

export function setWorkerTarget(state: GameState, target: Vec2): GameState {
  if (!Number.isFinite(target.x) || !Number.isFinite(target.z)) {
    return state;
  }

  return {
    ...state,
    worker: {
      ...state.worker,
      target: resolveWorkerPositionForState(state, target),
    },
  };
}

export function buyUpgrade(state: GameState, id: UpgradeId): GameState {
  const currentLevel = state.upgrades[id];
  if (currentLevel >= EGG_TOWER_MAX_UPGRADE_LEVEL) {
    return state;
  }

  const cost = getUpgradeCost(id, currentLevel);
  if (state.coins < cost) {
    return state;
  }

  const nextUpgrades = {
    ...state.upgrades,
    [id]: currentLevel + 1,
  };
  const next: GameState = {
    ...state,
    coins: state.coins - cost,
    upgrades: nextUpgrades,
    stats: {
      ...state.stats,
      upgradesBought: state.stats.upgradesBought + 1,
    },
  };

  if (id === 'coop') {
    const activeCoopCount = getDerivedStats(nextUpgrades).activeCoopCount;
    next.coops = state.coops.map((coop, index) => ({
      ...coop,
      unlocked: index < activeCoopCount,
    }));
  }

  return next;
}

export function canUnlockAutomation(
  state: GameState,
  id: AutomationId,
): boolean {
  if (state.automation[id] || state.coins < AUTOMATION_DEFINITIONS[id].cost) {
    return false;
  }
  return getAutomationRequirementProgress(state.stats, id).met;
}

export function unlockAutomation(
  state: GameState,
  id: AutomationId,
): GameState {
  if (!canUnlockAutomation(state, id)) {
    return state;
  }

  return {
    ...state,
    coins: state.coins - AUTOMATION_DEFINITIONS[id].cost,
    automation: {
      ...state.automation,
      [id]: true,
      collectorTimer:
        id === 'autoCollector' ? 0 : state.automation.collectorTimer,
      runnerTimer: id === 'marketRunner' ? 0 : state.automation.runnerTimer,
    },
  };
}
