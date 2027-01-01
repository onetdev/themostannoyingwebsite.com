/**
 * Shared linear corridor queue primitive.
 *
 * One-dimensional actors move along an axis in a single travel direction and
 * never pass each other. The resolver applies each actor's desired position,
 * blocks forward entry into closed stop regions without trapping actors already
 * inside, clamps every follower to at least `minGap` behind its leader (which
 * also cascades a reversing leader's backward push through the whole queue),
 * and reports actors that crossed the corridor bounds.
 *
 * Pure and deterministic: it knows nothing about customers, cars or the truck.
 */

export interface CorridorActor {
  /** Current position along the corridor axis (world units). */
  position: number;
  /** Position the actor would like to reach this tick. */
  desired: number;
}

export interface CorridorStopRegion {
  /** Lower-coordinate edge of the blocked strip. */
  from: number;
  /** Upper-coordinate edge of the blocked strip. */
  to: number;
  /** Closed regions block entry but never trap actors already inside. */
  closed: boolean;
  /** Extra stand-off before the entry edge where actors are held. */
  entryMargin?: number;
}

export interface CorridorQueueOptions {
  /** +1 travelling toward +X, -1 toward -X. */
  direction: 1 | -1;
  /** Minimum center-to-center distance between ordered actors. */
  minGap: number;
  /** Optional corridor bounds; actors crossing past them are reported. */
  min?: number;
  max?: number;
  stopRegions?: readonly CorridorStopRegion[];
}

export interface CorridorResolution {
  /** Final positions, same index order as input actors. */
  positions: number[];
  /** Indices that crossed a corridor bound this tick (recycle/remove). */
  exited: number[];
}

/** Signed distance forward along the travel direction. */
function forwardDistance(from: number, to: number, direction: 1 | -1): number {
  return (to - from) * direction;
}

/**
 * Clamps a forward-moving actor at the entry edge of the first closed region
 * it would cross this tick. Actors whose previous position is already inside
 * (or past) the region are never pulled back, so they can always walk/drive
 * out. Reversing actors are not affected.
 */
function clampAtClosedRegions(
  previous: number,
  desired: number,
  options: CorridorQueueOptions,
): number {
  const { direction, stopRegions } = options;
  if (!stopRegions) {
    return desired;
  }
  let clamped = desired;
  for (const region of stopRegions) {
    if (!region.closed) {
      continue;
    }
    // Entry edge along travel: lower edge going east, upper edge going west.
    const entry = direction > 0 ? region.from : region.to;
    // Actors already at/inside the strip (or past it) are never trapped: let
    // them keep their forward desired position and walk/drive out.
    if (forwardDistance(previous, entry, direction) <= 0) {
      continue;
    }
    // Stand-off line before the entry edge; crossing it or entering the region
    // clamps the actor at the stand-off.
    const stopLine = entry - direction * (region.entryMargin ?? 0);
    if (forwardDistance(clamped, stopLine, direction) <= 0) {
      clamped = stopLine;
    }
  }
  return clamped;
}

/** Clamps `position` so it stays at least `minGap` behind `leader`. */
function clampBehindLeader(
  position: number,
  leader: number,
  direction: 1 | -1,
  minGap: number,
): number {
  const limit = leader - direction * minGap;
  return direction > 0 ? Math.min(position, limit) : Math.max(position, limit);
}

/**
 * Resolves one tick of a one-directional corridor queue.
 *
 * Actors are resolved front-to-back in travel order: each one applies its
 * desired position (clamped at closed region entries), then is clamped to at
 * least `minGap` behind the already-resolved leader. A leader that moves
 * backward therefore pushes every follower behind it backward too, preserving
 * spacing through the whole line.
 *
 * @param actors actor positions/desires in caller index order
 * @param options corridor direction, minimum gap, optional bounds and stops
 */
/** Front-to-back travel order; ties keep caller index order. */
function getTravelOrder(
  actors: readonly CorridorActor[],
  direction: 1 | -1,
): number[] {
  return actors
    .map((_actor, index) => index)
    .sort((a, b) => {
      const delta =
        ((actors[b]?.position ?? 0) - (actors[a]?.position ?? 0)) * direction;
      return delta !== 0 ? delta : a - b;
    });
}

/** Indices whose resolved position crossed the optional corridor bounds. */
function getExitedIndices(
  positions: readonly number[],
  min: number | undefined,
  max: number | undefined,
): number[] {
  if (min === undefined && max === undefined) {
    return [];
  }
  const exited: number[] = [];
  positions.forEach((position, index) => {
    if (
      (min !== undefined && position < min) ||
      (max !== undefined && position > max)
    ) {
      exited.push(index);
    }
  });
  return exited;
}

/**
 * Resolves one tick of a one-directional corridor queue.
 *
 * Actors are resolved front-to-back in travel order: each one applies its
 * desired position (clamped at closed region entries), then is clamped to at
 * least `minGap` behind the already-resolved leader. A leader that moves
 * backward therefore pushes every follower behind it backward too, preserving
 * spacing through the whole line.
 *
 * @param actors actor positions/desires in caller index order
 * @param options corridor direction, minimum gap, optional bounds and stops
 */
export function resolveCorridorQueue(
  actors: readonly CorridorActor[],
  options: CorridorQueueOptions,
): CorridorResolution {
  const { direction, minGap, min, max } = options;
  const positions = actors.map((actor) => actor.position);
  if (actors.length === 0) {
    return { positions, exited: [] };
  }

  let leaderResolved: number | null = null;
  for (const index of getTravelOrder(actors, direction)) {
    const actor = actors[index];
    if (!actor) {
      continue;
    }
    let resolved = clampAtClosedRegions(actor.position, actor.desired, options);
    if (leaderResolved !== null) {
      resolved = clampBehindLeader(resolved, leaderResolved, direction, minGap);
    }
    positions[index] = resolved;
    leaderResolved = resolved;
  }

  return { positions, exited: getExitedIndices(positions, min, max) };
}
