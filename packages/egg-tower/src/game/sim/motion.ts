import { simulationConfig } from '#/config';
import type { Vec2 } from '#/game/types';

export interface Mover {
  x: number;
  z: number;
  facing: number;
}

/**
 * Steers an actor straight toward `target` by at most `step` units this tick.
 * Faces the travel direction unless a fixed `facing` (e.g. a backing vehicle)
 * is given. Returns true once the actor reaches the target.
 */
export function moveToward(
  actor: Mover,
  target: Vec2,
  step: number,
  fixedFacing?: number,
): boolean {
  const deltaX = target.x - actor.x;
  const deltaZ = target.z - actor.z;
  const distance = Math.hypot(deltaX, deltaZ);

  if (
    distance <= step ||
    distance < simulationConfig.navigation.moveTowardEpsilon
  ) {
    actor.x = target.x;
    actor.z = target.z;
    if (fixedFacing !== undefined) {
      actor.facing = fixedFacing;
    }
    return true;
  }

  actor.x += (deltaX / distance) * step;
  actor.z += (deltaZ / distance) * step;
  actor.facing = fixedFacing ?? Math.atan2(deltaX, deltaZ);
  return false;
}
