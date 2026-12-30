import type { EmployeeGoal, EmployeeId } from '#/game/types';
import {
  canEmployeeGoalBeOwnedBy,
  EMPLOYEE_GOAL_OWNER,
  transitionEmployeeGoal,
} from './employee-goal';

const ALL_GOALS: EmployeeGoal[] = [
  'idle',
  'collect',
  'deliver-kitchen',
  'deliver-stand',
  'collect-rotten',
  'deliver-trash',
  'cut-wheat',
  'deliver-silo',
  'collect-milk',
  'deliver-barn',
  'feeder-chicken',
  'feeder-cattle',
  'load-silo',
  'feeder-deliver',
  'cat-walk',
  'cat-sit',
  'cat-run',
];

const ALL_ROLES: EmployeeId[] = [
  'autoCollector',
  'autoCook',
  'marketRunner',
  'autoTrash',
  'feeder',
  'cat',
  'harvester',
];

describe('employee goal machine', () => {
  it('lets a role enter any goal it owns from idle', () => {
    const owned = Object.entries(EMPLOYEE_GOAL_OWNER);
    expect(owned.length).toBeGreaterThan(0);
    for (const [goal, owner] of owned) {
      expect(
        transitionEmployeeGoal(
          owner as EmployeeId,
          'idle',
          goal as EmployeeGoal,
        ),
      ).toBe(goal);
    }
  });

  it('always allows going idle from any goal', () => {
    for (const role of ALL_ROLES) {
      for (const goal of ALL_GOALS) {
        expect(transitionEmployeeGoal(role, goal, 'idle')).toBe('idle');
      }
    }
  });

  it('rejects goals owned by another role', () => {
    expect(canEmployeeGoalBeOwnedBy('cat', 'cat-run')).toBe(true);
    expect(canEmployeeGoalBeOwnedBy('harvester', 'cat-run')).toBe(false);
    expect(canEmployeeGoalBeOwnedBy('autoCollector', 'deliver-stand')).toBe(
      false,
    );
    expect(
      transitionEmployeeGoal('autoCollector', 'collect', 'deliver-stand'),
    ).toBe('collect');
    expect(transitionEmployeeGoal('cat', 'cat-sit', 'deliver-silo')).toBe(
      'cat-sit',
    );
  });

  it('follows the role-specific transition paths', () => {
    expect(
      transitionEmployeeGoal('autoCollector', 'collect', 'deliver-kitchen'),
    ).toBe('deliver-kitchen');
    expect(
      transitionEmployeeGoal(
        'autoCollector',
        'deliver-kitchen',
        'deliver-kitchen',
      ),
    ).toBe('deliver-kitchen');
    expect(
      transitionEmployeeGoal('marketRunner', 'deliver-stand', 'deliver-stand'),
    ).toBe('deliver-stand');
    expect(
      transitionEmployeeGoal('feeder', 'load-silo', 'feeder-deliver'),
    ).toBe('feeder-deliver');
    expect(
      transitionEmployeeGoal('feeder', 'feeder-deliver', 'feeder-chicken'),
    ).toBe('feeder-chicken');
    expect(
      transitionEmployeeGoal('feeder', 'feeder-chicken', 'load-silo'),
    ).toBe('load-silo');
    expect(
      transitionEmployeeGoal('feeder', 'feeder-deliver', 'feeder-cattle'),
    ).toBe('feeder-cattle');
    expect(transitionEmployeeGoal('cat', 'cat-walk', 'cat-sit')).toBe(
      'cat-sit',
    );
    expect(transitionEmployeeGoal('cat', 'cat-sit', 'cat-run')).toBe('cat-run');
    expect(transitionEmployeeGoal('cat', 'cat-sit', 'cat-sit')).toBe('cat-sit');
    expect(transitionEmployeeGoal('cat', 'cat-run', 'cat-sit')).toBe('cat-sit');
    expect(
      transitionEmployeeGoal('harvester', 'cut-wheat', 'deliver-silo'),
    ).toBe('deliver-silo');
    expect(
      transitionEmployeeGoal('autoTrash', 'collect-rotten', 'deliver-trash'),
    ).toBe('deliver-trash');
  });

  it('lets work goals re-enter themselves when a route is re-planned', () => {
    expect(transitionEmployeeGoal('autoCollector', 'collect', 'collect')).toBe(
      'collect',
    );
    expect(
      transitionEmployeeGoal(
        'autoCollector',
        'deliver-kitchen',
        'deliver-kitchen',
      ),
    ).toBe('deliver-kitchen');
    expect(
      transitionEmployeeGoal('marketRunner', 'deliver-stand', 'deliver-stand'),
    ).toBe('deliver-stand');
    expect(
      transitionEmployeeGoal('autoTrash', 'collect-rotten', 'collect-rotten'),
    ).toBe('collect-rotten');
    expect(
      transitionEmployeeGoal('autoTrash', 'deliver-trash', 'deliver-trash'),
    ).toBe('deliver-trash');
    expect(transitionEmployeeGoal('harvester', 'cut-wheat', 'cut-wheat')).toBe(
      'cut-wheat',
    );
    expect(
      transitionEmployeeGoal('harvester', 'deliver-silo', 'deliver-silo'),
    ).toBe('deliver-silo');
    expect(transitionEmployeeGoal('feeder', 'load-silo', 'load-silo')).toBe(
      'load-silo',
    );
    expect(
      transitionEmployeeGoal('feeder', 'feeder-deliver', 'feeder-deliver'),
    ).toBe('feeder-deliver');
    expect(
      transitionEmployeeGoal('feeder', 'feeder-chicken', 'feeder-chicken'),
    ).toBe('feeder-chicken');
    expect(
      transitionEmployeeGoal('feeder', 'feeder-cattle', 'feeder-cattle'),
    ).toBe('feeder-cattle');
  });

  it('still routes pick-up returns through idle after a delivery', () => {
    for (const [role, goal] of [
      ['autoCollector', 'deliver-kitchen'],
      ['autoTrash', 'deliver-trash'],
      ['harvester', 'deliver-silo'],
    ] as const) {
      expect(transitionEmployeeGoal(role, goal, 'idle')).toBe('idle');
    }
    expect(
      transitionEmployeeGoal('feeder', 'feeder-chicken', 'load-silo'),
    ).toBe('load-silo');
  });

  it('rejects transitions outside the allowed table', () => {
    expect(
      transitionEmployeeGoal(
        'autoCollector',
        'deliver-kitchen',
        'deliver-stand',
      ),
    ).toBe('deliver-kitchen');
    expect(
      transitionEmployeeGoal('autoCollector', 'collect', 'collect-milk'),
    ).toBe('collect');
    expect(
      transitionEmployeeGoal('feeder', 'load-silo', 'feeder-chicken'),
    ).toBe('load-silo');
    expect(
      transitionEmployeeGoal('marketRunner', 'deliver-stand', 'idle'),
    ).toBe('idle');
    expect(
      transitionEmployeeGoal('harvester', 'deliver-silo', 'deliver-kitchen'),
    ).toBe('deliver-silo');
    expect(
      transitionEmployeeGoal('feeder', 'feeder-deliver', 'load-silo'),
    ).toBe('feeder-deliver');
  });
});
