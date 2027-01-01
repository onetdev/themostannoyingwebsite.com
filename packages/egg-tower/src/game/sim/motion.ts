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
