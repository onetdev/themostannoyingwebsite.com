import { FARM_LAYOUT } from '#/game/layout/positions';
import {
  finiteOr,
  isNavPointSafe,
  type NavPoint,
  seededUnit,
} from '#/game/nav/subgrid';
import { getPondNavWorld } from './pond-nav';

export const FISH_COUNT = 4;
const FISH_IDLE_SPEED = 0.24;
const FISH_DART_SPEED = 1.15;
const FISH_ACCEL = 2.4;
const FISH_DECEL = 1.6;
const FISH_TURN_RATE = 3.2;
const FISH_ARRIVE_RADIUS = 0.16;
const FISH_MILL_SECONDS = 3.4;
const FISH_IDLE_LEG_SECONDS = 2.6;
const FISH_MAX_STEP_DT = 0.25;

/** Home offsets around the pond centre, all in open water east of the pier. */
const FISH_HOME_OFFSETS: readonly NavPoint[] = [
  { x: 0.9, z: -1.0 },
  { x: 1.7, z: 0.2 },
  { x: 1.0, z: 1.1 },
  { x: -0.1, z: 0.6 },
];

export interface FishState {
  id: number;
  x: number;
  z: number;
  heading: number;
  speed: number;
  homeX: number;
  homeZ: number;
  targetX: number;
  targetZ: number;
  /** Seconds left milling around a feed point (0 = idling near home). */
  mill: number;
  /** Seconds until the next idle target is picked. */
  idleTimer: number;
  serial: number;
  phase: number;
}

export type FishSchoolState = FishState[];

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function approachSpeed(
  current: number,
  target: number,
  up: number,
  down: number,
): number {
  if (current < target) {
    return Math.min(target, current + up);
  }
  return Math.max(target, current - down);
}

function pickIdleTarget(fish: FishState): void {
  const salt = fish.serial * 29 + fish.id * 7;
  const angle = seededUnit(fish.id, salt + 1) * Math.PI * 2;
  const radius = 0.35 + seededUnit(fish.id, salt + 2) * 0.55;
  fish.targetX = fish.homeX + Math.cos(angle) * radius;
  fish.targetZ = fish.homeZ + Math.sin(angle) * radius * 0.7;
  fish.idleTimer = FISH_IDLE_LEG_SECONDS;
}

export function createFishSchool(): FishSchoolState {
  const { pond } = FARM_LAYOUT;
  const school: FishSchoolState = [];
  for (let index = 0; index < FISH_COUNT; index += 1) {
    const offset = FISH_HOME_OFFSETS[index % FISH_HOME_OFFSETS.length] ?? {
      x: 0,
      z: 0,
    };
    const homeX = pond.x + offset.x;
    const homeZ = pond.z + offset.z;
    const fish: FishState = {
      id: index + 1,
      x: homeX,
      z: homeZ,
      heading: (seededUnit(index + 1, 3) * Math.PI * 2) % (Math.PI * 2),
      speed: FISH_IDLE_SPEED * 0.5,
      homeX,
      homeZ,
      targetX: homeX,
      targetZ: homeZ,
      mill: 0,
      idleTimer: 0,
      serial: 0,
      phase: seededUnit(index + 1, 5) * Math.PI * 2,
    };
    pickIdleTarget(fish);
    school.push(fish);
  }
  return school;
}

/**
 * Sends the school to the crumb impact points. Each fish takes the nearest
 * unused target so the school spreads across the splashes.
 */
export function convergeFishOnFeed(
  school: FishSchoolState,
  targets: readonly NavPoint[],
): void {
  if (targets.length === 0) {
    return;
  }
  const taken = new Set<number>();
  for (const fish of school) {
    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    targets.forEach((target, index) => {
      if (taken.has(index)) {
        return;
      }
      const distance = Math.hypot(target.x - fish.x, target.z - fish.z);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    });
    const target = targets[bestIndex] ?? targets[0];
    if (!target) {
      continue;
    }
    taken.add(bestIndex);
    fish.targetX = target.x;
    fish.targetZ = target.z;
    fish.mill = FISH_MILL_SECONDS;
    fish.idleTimer = 0;
  }
}

function stepFish(fish: FishState, dt: number, pierBuilt: boolean): void {
  const world = getPondNavWorld(pierBuilt);
  if (fish.mill > 0) {
    fish.mill = Math.max(0, fish.mill - dt);
    if (fish.mill === 0) {
      fish.serial += 1;
      pickIdleTarget(fish);
    }
  } else {
    fish.idleTimer = Math.max(0, fish.idleTimer - dt);
    const toTarget = Math.hypot(fish.targetX - fish.x, fish.targetZ - fish.z);
    if (fish.idleTimer === 0 || toTarget <= FISH_ARRIVE_RADIUS) {
      fish.serial += 1;
      pickIdleTarget(fish);
    }
  }
  let dx = fish.targetX - fish.x;
  let dz = fish.targetZ - fish.z;
  let distance = Math.hypot(dx, dz);
  const isFeeding = fish.mill > 0;
  if (isFeeding && distance <= FISH_ARRIVE_RADIUS) {
    // Reached a crumb: nibble in a small circle instead of darting past it.
    fish.serial += 1;
    const angle = seededUnit(fish.id, fish.serial * 17 + 3) * Math.PI * 2;
    fish.targetX = fish.x + Math.cos(angle) * 0.22;
    fish.targetZ = fish.z + Math.sin(angle) * 0.22;
    dx = fish.targetX - fish.x;
    dz = fish.targetZ - fish.z;
    distance = Math.hypot(dx, dz);
  }
  if (distance > 1e-4) {
    const desired = Math.atan2(dx, dz);
    const delta = normalizeAngle(desired - fish.heading);
    const maxTurn = FISH_TURN_RATE * dt;
    fish.heading = normalizeAngle(
      fish.heading + clamp(delta, -maxTurn, maxTurn),
    );
  }
  const targetSpeed = isFeeding ? FISH_DART_SPEED : FISH_IDLE_SPEED;
  const accel = (isFeeding ? FISH_ACCEL : FISH_ACCEL * 0.5) * dt;
  const decel = (isFeeding ? FISH_DECEL : FISH_DECEL * 0.5) * dt;
  fish.speed = approachSpeed(fish.speed, targetSpeed, accel, decel);
  const travel = fish.speed * dt;
  const candidate = {
    x: fish.x + Math.sin(fish.heading) * travel,
    z: fish.z + Math.cos(fish.heading) * travel,
  };
  if (isNavPointSafe(world, candidate.x, candidate.z)) {
    fish.x = candidate.x;
    fish.z = candidate.z;
  } else {
    // Turn back toward open water instead of leaving the ellipse.
    fish.heading = normalizeAngle(fish.heading + Math.PI * 0.75);
  }
}

/** Advances every fish in the school for one render frame. */
export function stepFishSchool(
  school: FishSchoolState,
  dt: number,
  pierBuilt: boolean,
): void {
  const safeDt = Number.isFinite(dt) ? clamp(dt, 0, FISH_MAX_STEP_DT) : 0;
  if (safeDt <= 0) {
    return;
  }
  for (const fish of school) {
    fish.x = finiteOr(fish.x, fish.homeX);
    fish.z = finiteOr(fish.z, fish.homeZ);
    stepFish(fish, safeDt, pierBuilt);
  }
}
