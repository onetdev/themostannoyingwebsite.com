import { clockConfig } from '#/config';
import { wrapTimeOfDay } from '#/game/clock';
import {
  AUTOMATION_ORDER,
  createDefaultAutomation,
  createDefaultUpgrades,
  UPGRADE_DEFINITIONS,
  type UpgradeId,
} from '#/game/progression';
import type { AutomationState, GameState, UpgradeLevels } from '#/game/types';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function clampInt(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return min;
  }
  return Math.min(Math.max(Math.round(value), min), max);
}

export function clampUnit(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.min(Math.max(value, 0), 1);
}

export function readCoordinate(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function readNonNegative(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(value, 0);
}

export function readFinite(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return value;
}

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
