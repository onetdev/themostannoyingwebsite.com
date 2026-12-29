import { ufoConfig } from '#/config';
import type { UfoState, Vec2 } from '#/game';

/** World-space hover/beam point for the saucer and its cow target. */
export interface UfoPose {
  /** Saucer world position. */
  x: number;
  y: number;
  z: number;
  /** Heading (radians) the saucer faces while flying. */
  facing: number;
  /** Bank/tilt around the travel axis while flying in or climbing out. */
  bank: number;
  /** 0..1 beam strength (fades in on arrival, out on departure). */
  beam: number;
  /** 0..1 how far the cow has been lifted off the ground. */
  lift: number;
  /** True while the saucer is flying in or away from the hover point. */
  flying: boolean;
}

export interface UfoPoseInput {
  ufo: UfoState;
  /** Cow slot ground position (the hover/beam target). */
  target: Vec2;
  /** Deterministic animation clock (`state.elapsed`). */
  elapsed: number;
  /** True when the sim will actually take the cow (god mode keeps it safe). */
  willAbduct: boolean;
}

/** Off-island spawn/exit point relative to the beam target. */
export function ufoApproachVector(): Vec2 {
  // Far southwest of the island, so the saucer crosses the diorama diagonally.
  return { x: -16, z: -12 };
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(t: number): number {
  const clamped = clamp01(t);
  return clamped * clamped * (3 - 2 * clamped);
}

/**
 * Pure saucer animation math: hover height, diagonal glide in/out, bank angle,
 * beam strength and cow lift progress for one frame of a UFO visit.
 */
export function getUfoPose({
  ufo,
  target,
  elapsed,
  willAbduct,
}: UfoPoseInput): UfoPose {
  const hoverY = ufoConfig.altitude + Math.sin(elapsed * 1.6) * 0.12;
  const hoverX = target.x + Math.sin(elapsed * 0.7) * 0.06;
  const hoverZ = target.z + Math.cos(elapsed * 0.5) * 0.05;

  if (ufo.phase === 'arriving') {
    const t = smoothstep(ufo.phaseTimer / ufoConfig.arriveSeconds);
    const approach = ufoApproachVector();
    const x = target.x + approach.x * (1 - t) + (hoverX - target.x) * t;
    const z = target.z + approach.z * (1 - t) + (hoverZ - target.z) * t;
    // Arcs up from below the hover altitude so it reads as descending in.
    const y = hoverY + (1 - t) * 2.4;
    return {
      x,
      y,
      z,
      facing: Math.atan2(target.x - x, target.z - z),
      bank: Math.sin(t * Math.PI) * 0.18,
      beam: 0,
      lift: 0,
      flying: true,
    };
  }

  if (ufo.phase === 'beaming') {
    const progress = clamp01(ufo.phaseTimer / ufoConfig.beamSeconds);
    const beamIn = smoothstep(progress / 0.18);
    const beamOut = 1 - smoothstep((progress - 0.88) / 0.12);
    const lift = willAbduct ? smoothstep(progress) : 0;
    return {
      x: hoverX,
      y: hoverY,
      z: hoverZ,
      facing: Math.atan2(target.x - hoverX, target.z - hoverZ),
      bank: Math.sin(elapsed * 2.4) * 0.04,
      beam: beamIn * beamOut,
      lift,
      flying: false,
    };
  }

  // `leaving`: climb away along the approach diagonal.
  const t = clamp01(ufo.phaseTimer / ufoConfig.leaveSeconds);
  const approach = ufoApproachVector();
  const eased = t * t;
  return {
    x: target.x + approach.x * eased,
    y: hoverY + eased * 3.2,
    z: target.z + approach.z * eased,
    facing: Math.atan2(approach.x, approach.z),
    bank: Math.sin(t * Math.PI) * 0.16,
    beam: 0,
    lift: ufo.abducted ? 1 : 0,
    flying: true,
  };
}
