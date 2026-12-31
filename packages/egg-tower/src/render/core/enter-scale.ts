import { renderConfig } from '#/config';
import { getCustomerTravelPoints } from '#/game/layout/positions';
import type { CustomerState } from '#/game/types';

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Stateless customer entry/exit progress (0..1): grows in over the first
 * stretch from the pavement spawn point and (for leaving customers) shrinks
 * out over the last stretch to the pavement exit so removal at the exit is
 * invisible. Pure position/phase math means pool index shifts never restart
 * an active customer's transition.
 */
export function getCustomerEnterProgress(
  customer: Pick<CustomerState, 'x' | 'z' | 'phase'>,
  islandSeed: number,
): number {
  const { spawn, exit } = getCustomerTravelPoints(islandSeed);
  const scaleDistance = renderConfig.customers.enterScaleDistance;
  const fadeIn = clamp01(
    Math.hypot(customer.x - spawn.x, customer.z - spawn.z) / scaleDistance,
  );
  if (customer.phase !== 'leaving') {
    return fadeIn;
  }
  const fadeOut = clamp01(
    Math.hypot(exit.x - customer.x, exit.z - customer.z) / scaleDistance,
  );
  return Math.min(fadeIn, fadeOut);
}

/**
 * Eased model scale for a 0..1 entry/exit progress. The actor's real shadow
 * map tracks the scaled mesh, so scaling the ground-anchored model from ~0 up
 * to full size makes its real shadow grow in continuously — no binary
 * castShadow handoff, no pop. At full progress the scale is exactly 1
 * (shadow unperturbed).
 */
export function getEnterScale(progress: number): number {
  const t = clamp01(progress);
  return t * t * (3 - 2 * t);
}
