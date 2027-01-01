import { clampInt, isRecord, readNonNegative } from '@maw/utils/sanitize';
import { clockConfig } from '#/config';
import { wrapTimeOfDay } from '#/game/clock';
import {
  AUTOMATION_ORDER,
  createDefaultAutomation,
  createDefaultUpgrades,
  UPGRADE_DEFINITIONS,
  type UpgradeId,
} from '#/game/progression';
import {
  createDefaultPurchases,
  getPurchaseMaxLevel,
  INITIAL_PURCHASE_LEVELS,
  PURCHASE_ORDER,
  type PurchaseLevels,
} from '#/game/purchases/registry';
import type { AutomationState, GameState, UpgradeLevels } from '#/game/types';

export function readUpgrades(raw: unknown): UpgradeLevels {
  const upgrades: UpgradeLevels = createDefaultUpgrades();
  if (!isRecord(raw)) {
    return upgrades;
  }
  for (const id of Object.keys(upgrades) as UpgradeId[]) {
    upgrades[id] = clampInt(raw[id], 1, UPGRADE_DEFINITIONS[id].maxLevel);
  }
  return upgrades;
}

/**
 * Reads the canonical purchase levels, clamping each node to
 * `[initialLevel, maxLevel]`. Missing or invalid nodes keep their fresh-farm
 * value, so a hand-edited save can never unlock or over-level a track.
 */
export function readPurchases(raw: unknown): PurchaseLevels {
  const purchases = createDefaultPurchases();
  if (!isRecord(raw)) {
    return purchases;
  }
  for (const id of PURCHASE_ORDER) {
    const initial = INITIAL_PURCHASE_LEVELS[id] ?? 0;
    purchases[id] = clampInt(raw[id], initial, getPurchaseMaxLevel(id));
  }
  return purchases;
}

export function readAutomation(raw: unknown): AutomationState {
  const automation = createDefaultAutomation();
  if (!isRecord(raw)) {
    return automation;
  }
  for (const id of AUTOMATION_ORDER) {
    automation[id] = raw[id] === true;
  }
  // The harvester machine flag lives beside the hires; it is owned by the
  // `harvester` upgrade track but can be reset separately (firing the machine).
  automation.harvester = raw.harvester === true;
  return automation;
}

export function readLamps(raw: unknown, fallback: boolean[]): boolean[] {
  if (!Array.isArray(raw)) {
    return fallback;
  }
  return fallback.map((_, index) => raw[index] === true);
}

export function readCheats(raw: unknown): GameState['cheats'] {
  const cheats = isRecord(raw) ? raw : {};
  const timeOverride =
    cheats.timeOverride === 'midnight' || cheats.timeOverride === 'noon'
      ? cheats.timeOverride
      : null;
  return {
    godMode: cheats.godMode === true,
    debugPaths: cheats.debugPaths === true,
    timeOverride,
    wireframe: cheats.wireframe === true,
    cheated: cheats.cheated === true,
  };
}

export function readClock(raw: unknown): {
  elapsed: number;
  timeOfDay: number;
  day: number;
} {
  const source = isRecord(raw) ? raw : {};
  const timeOfDay =
    typeof source.timeOfDay === 'number' && Number.isFinite(source.timeOfDay)
      ? wrapTimeOfDay(source.timeOfDay)
      : clockConfig.phases.dawn;
  return {
    elapsed: readNonNegative(source.elapsed),
    timeOfDay,
    day: Math.max(1, clampInt(source.day, 1, 9_999_999)),
  };
}
