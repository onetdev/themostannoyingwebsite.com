import { getCoopFrontPoint, getTrashPoint } from '../config';
import { planDirtPath } from '../layout/path-network';
import {
  createEmployees,
  hasReached,
  idle,
  isHeadingTo,
  moveAlongPath,
  setDestination,
} from './sim-employees';
import { createInitialState } from './simulation';

const WALK_SPEED = 4;
const WALK_STEP = 0.2;

function walkRoute(
  employee: ReturnType<typeof createEmployees>['autoCollector'],
): void {
  for (let step = 0; step < 400 && employee.path.length > 0; step += 1) {
    moveAlongPath(employee, WALK_SPEED, WALK_STEP);
  }
}

describe('employee arrival semantics', () => {
  it('treats a finished route to an off-dirt service point as reached', () => {
    const state = createInitialState();
    const employee = createEmployees().autoCollector;
    const trash = getTrashPoint();

    setDestination(employee, trash, state);
    expect(employee.destination).toEqual(trash);
    expect(isHeadingTo(employee, trash)).toBe(true);

    walkRoute(employee);

    expect(employee.path).toEqual([]);
    // The dirt route snaps short of the trash bin, so distance alone would
    // report "not arrived". The finished route must still count.
    expect(
      Math.hypot(employee.x - trash.x, employee.z - trash.z),
    ).toBeGreaterThan(0.2);
    expect(hasReached(employee, trash)).toBe(true);
  });

  it('keeps serving the coop front even though it sits beside the dirt', () => {
    const state = createInitialState();
    const employee = createEmployees().autoCollector;
    const front = getCoopFrontPoint(state.coops[0] ?? { x: 0, z: 0 });

    const route = planDirtPath({ x: employee.x, z: employee.z }, front);
    expect(route.length).toBeGreaterThan(0);
    // Every planned waypoint is on a dirt cell; the target itself is not.
    setDestination(employee, front, state);
    walkRoute(employee);
    expect(hasReached(employee, front)).toBe(true);
  });

  it('does not report arrival for a target it merely planned but never reached', () => {
    const state = createInitialState();
    const employee = createEmployees().autoCollector;
    const trash = getTrashPoint();
    setDestination(employee, trash, state);
    expect(employee.path.length).toBeGreaterThan(0);
    expect(hasReached(employee, trash)).toBe(false);
  });

  it('clears the destination when idling', () => {
    const state = createInitialState();
    const employee = createEmployees().autoCollector;
    setDestination(employee, getTrashPoint(), state);
    idle(employee);
    expect(employee.destination).toBeNull();
    expect(employee.path).toEqual([]);
    expect(isHeadingTo(employee, getTrashPoint())).toBe(false);
  });

  it('does not record a destination when no dirt route exists', () => {
    const state = createInitialState();
    const employee = createEmployees().autoCollector;
    const farOffFarm = { x: 999, z: 999 };
    setDestination(employee, farOffFarm, state);
    expect(employee.path).toEqual([]);
    expect(employee.destination).toBeNull();
    // An unreachable target must never count as an arrival.
    expect(hasReached(employee, farOffFarm)).toBe(false);
  });
});
