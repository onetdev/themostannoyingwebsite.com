import { farmConfig } from '#/config';
import { FARM_LAYOUT } from '#/game/layout/positions';
import type { GameState, SimulationEvent } from '#/game/types';

/**
 * Advances the pier-end feeding spot. The worker pays one carried wheat after
 * dwelling on the spot; crumbs are then scattered into the pond for the fish.
 * Feeding requires the pier (to stand on the spot) and a stocked fish school.
 */
export function updatePondFeeding(
  state: GameState,
  dt: number,
  events: SimulationEvent[],
): void {
  const pondFeed = state.pondFeed;
  pondFeed.cooldown = Math.max(0, pondFeed.cooldown - dt);
  const { worker, purchases } = state;
  const isUnlocked = purchases.pier >= 1 && purchases.fish >= 1;
  const isAtSpot =
    Math.hypot(
      worker.x - FARM_LAYOUT.pondFeed.x,
      worker.z - FARM_LAYOUT.pondFeed.z,
    ) <= farmConfig.pond.feedRadius;
  if (
    !isUnlocked ||
    !isAtSpot ||
    worker.isMoving ||
    worker.carriedWheat < 1 ||
    pondFeed.cooldown > 0
  ) {
    pondFeed.elapsed = 0;
    return;
  }
  pondFeed.elapsed += dt;
  if (pondFeed.elapsed < farmConfig.pond.feedDwellSeconds) {
    return;
  }
  worker.carriedWheat = Math.max(0, worker.carriedWheat - 1);
  pondFeed.elapsed = 0;
  pondFeed.cooldown = farmConfig.pond.feedCooldownSeconds;
  events.push({
    type: 'pond-fed',
    x: FARM_LAYOUT.pondFeed.x,
    z: FARM_LAYOUT.pondFeed.z,
    count: farmConfig.pond.feedCrumbCount,
  });
}
