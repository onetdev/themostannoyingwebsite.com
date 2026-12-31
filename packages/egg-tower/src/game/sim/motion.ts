import { simulationConfig } from '#/config';
import type { Vec2 } from '#/game/types';

export interface Mover {
  x: number;
  z: number;
  facing: number;
}

/** Position and heading reached by one straight step, without mutating input. */
export function getMoveTowardPose(
  position: Pick<Mover, 'x' | 'z' | 'facing'>,
  target: Vec2,
  step: number,
  fixedFacing?: number,
): Mover & { arrived: boolean } {
  const deltaX = target.x - position.x;
  const deltaZ = target.z - position.z;
  const distance = Math.hypot(deltaX, deltaZ);
  const arrived =
    distance <= step ||
    distance < simulationConfig.navigation.moveTowardEpsilon;
  if (arrived) {
    return {
      x: target.x,
      z: target.z,
      facing: fixedFacing ?? position.facing,
      arrived: true,
    };
  }
  return {
    x: position.x + (deltaX / distance) * step,
    z: position.z + (deltaZ / distance) * step,
    facing: fixedFacing ?? Math.atan2(deltaX, deltaZ),
    arrived: false,
  };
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
  const result = getMoveTowardPose(actor, target, step, fixedFacing);
  actor.x = result.x;
  actor.z = result.z;
  // Only touch `facing` on an unfinished step or when explicitly constrained.
  if (!result.arrived || fixedFacing !== undefined) {
    actor.facing = result.facing;
  }
  return result.arrived;
}
