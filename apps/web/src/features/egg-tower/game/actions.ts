import { resolveWorkerPositionForState } from './collision';
import {
  AUTOMATION_DEFINITIONS,
  type AutomationId,
  COOP_PLOT_COSTS,
  EGG_TOWER_MAX_UPGRADE_LEVEL,
  getAutomationRequirementProgress,
  getCoopPlotCost,
  getDerivedStats,
  getUpgradeCost,
  HEN_COST,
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

  const next: GameState = {
    ...state,
    coins: state.coins - cost,
    upgrades: {
      ...state.upgrades,
      [id]: currentLevel + 1,
    },
    stats: {
      ...state.stats,
      upgradesBought: state.stats.upgradesBought + 1,
    },
  };
  return next;
}

export function canBuyCoopPlot(state: GameState, index: number): boolean {
  const coop = state.coops[index];
  const cost = getCoopPlotCost(index);
  if (!coop || coop.unlocked || cost === null) {
    return false;
  }
  return state.coins >= cost;
}

export function buyCoopPlot(state: GameState, index: number): GameState {
  if (!canBuyCoopPlot(state, index)) {
    return state;
  }
  const cost = COOP_PLOT_COSTS[index] ?? 0;
  return {
    ...state,
    coins: state.coins - cost,
    coops: state.coops.map((coop, coopIndex) =>
      coopIndex === index
        ? { ...coop, unlocked: true, hens: coop.hens > 0 ? coop.hens : 1 }
        : coop,
    ),
    stats: {
      ...state.stats,
      upgradesBought: state.stats.upgradesBought + 1,
    },
  };
}

export function canBuyHen(state: GameState, coopIndex: number): boolean {
  const coop = state.coops[coopIndex];
  if (!coop?.unlocked || state.coins < HEN_COST) {
    return false;
  }
  const derived = getDerivedStats(state.upgrades);
  return coop.hens < derived.henCapacity;
}

export function buyHen(state: GameState, coopIndex: number): GameState {
  if (!canBuyHen(state, coopIndex)) {
    return state;
  }
  return {
    ...state,
    coins: state.coins - HEN_COST,
    coops: state.coops.map((coop, index) =>
      index === coopIndex ? { ...coop, hens: coop.hens + 1 } : coop,
    ),
  };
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
    },
    employees: {
      ...state.employees,
      [id]: {
        ...state.employees[id],
        x: AUTOMATION_DEFINITIONS[id].home.x,
        z: AUTOMATION_DEFINITIONS[id].home.z,
        goal: 'idle',
        path: [],
        timer: 0,
      },
    },
  };
}
