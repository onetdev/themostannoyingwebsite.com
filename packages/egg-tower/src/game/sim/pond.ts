import {
  FARM_LAYOUT,
  POND_FEED_COOLDOWN_SECONDS,
  POND_FEED_CRUMB_COUNT,
  POND_FEED_DWELL_SECONDS,
  POND_FEED_RADIUS,
} from '#/game/config';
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
  const { worker, buildings } = state;
  const isUnlocked = buildings.pierBuilt && buildings.pondFish;
  const isAtSpot =
    Math.hypot(
      worker.x - FARM_LAYOUT.pondFeed.x,
      worker.z - FARM_LAYOUT.pondFeed.z,
    ) <= POND_FEED_RADIUS;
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
  if (pondFeed.elapsed < POND_FEED_DWELL_SECONDS) {
    return;
  }
  worker.carriedWheat = Math.max(0, worker.carriedWheat - 1);
  pondFeed.elapsed = 0;
  pondFeed.cooldown = POND_FEED_COOLDOWN_SECONDS;
  events.push({
    type: 'pond-fed',
    x: FARM_LAYOUT.pondFeed.x,
    z: FARM_LAYOUT.pondFeed.z,
    count: POND_FEED_CRUMB_COUNT,
  });
}
