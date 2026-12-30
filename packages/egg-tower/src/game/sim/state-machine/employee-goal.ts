/**
 * Explicit goal transitions for simulated employees.
 *
 * Each employee role owns a fixed set of goals and may only move between them
 * along the allowed transitions below. `idle` is reachable from every goal so
 * a role can always reset; unowned or disallowed targets are rejected and the
 * current goal is returned unchanged.
 */
import type { EmployeeGoal, EmployeeId } from '#/game/types';

/** Role that is allowed to be in each non-idle goal. */
export const EMPLOYEE_GOAL_OWNER: Partial<Record<EmployeeGoal, EmployeeId>> = {
  collect: 'autoCollector',
  'deliver-kitchen': 'autoCollector',
  'deliver-stand': 'marketRunner',
  'collect-rotten': 'autoTrash',
  'deliver-trash': 'autoTrash',
  'cut-wheat': 'harvester',
  'deliver-silo': 'harvester',
  'load-silo': 'feeder',
  'feeder-deliver': 'feeder',
  'feeder-chicken': 'feeder',
  'feeder-cattle': 'feeder',
  'cat-walk': 'cat',
  'cat-run': 'cat',
  'cat-sit': 'cat',
  'cat-flee': 'cat',
  'collect-milk': 'milkHand',
  'deliver-barn': 'milkHand',
  'shop-stand': 'shopkeeper',
};

const ALLOWED_TRANSITIONS: Record<EmployeeGoal, readonly EmployeeGoal[]> = {
  idle: [],
  // A route can be dropped (blocked target or stuck watchdog) and re-planned
  // to the same goal, so every work goal may re-enter itself.
  collect: ['collect', 'deliver-kitchen'],
  'deliver-kitchen': ['deliver-kitchen'],
  'deliver-stand': ['deliver-stand'],
  'collect-rotten': ['collect-rotten', 'deliver-trash'],
  'deliver-trash': ['deliver-trash'],
  'cut-wheat': ['cut-wheat', 'deliver-silo'],
  'deliver-silo': ['deliver-silo'],
  'collect-milk': ['collect-milk', 'deliver-barn'],
  'deliver-barn': ['deliver-barn'],
  'shop-stand': ['shop-stand'],
  'load-silo': ['load-silo', 'feeder-deliver'],
  'feeder-deliver': ['feeder-deliver', 'feeder-chicken', 'feeder-cattle'],
  'feeder-chicken': ['feeder-chicken', 'load-silo'],
  'feeder-cattle': ['feeder-cattle', 'load-silo'],
  'cat-walk': ['cat-walk', 'cat-sit', 'cat-flee'],
  'cat-run': ['cat-run', 'cat-sit', 'cat-flee'],
  'cat-sit': ['cat-sit', 'cat-walk', 'cat-run', 'cat-flee'],
  'cat-flee': ['cat-flee', 'cat-sit', 'cat-walk', 'cat-run'],
};

export function canEmployeeGoalBeOwnedBy(
  role: EmployeeId,
  goal: EmployeeGoal,
): boolean {
  const owner = EMPLOYEE_GOAL_OWNER[goal];
  return owner === undefined || owner === role;
}

export function transitionEmployeeGoal(
  role: EmployeeId,
  current: EmployeeGoal,
  next: EmployeeGoal,
): EmployeeGoal {
  if (!canEmployeeGoalBeOwnedBy(role, next)) {
    return current;
  }
  if (next === 'idle') {
    return 'idle';
  }
  if (current === 'idle') {
    return next;
  }
  return ALLOWED_TRANSITIONS[current].includes(next) ? next : current;
}
