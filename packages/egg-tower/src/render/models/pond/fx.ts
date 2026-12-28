import { convergeFishOnFeed } from '#/render/actors/fish-school';
import { pickCrumbTargets } from '#/render/actors/pond-nav';
import type { CrumbSpawn, FeedSpawn, PondLife, RippleSpawn } from './types';

const CRUMB_START_Y = 0.95;
const CRUMB_LAND_Y = 0.07;
const RIPPLE_Y = 0.07;

export function spawnRipple(life: PondLife, spawn: RippleSpawn): void {
  const index = life.nextRipple % life.ripples.length;
  const ripple = life.ripples[index];
  if (!ripple) {
    return;
  }
  life.nextRipple = index + 1;
  ripple.active = true;
  ripple.start = spawn.elapsed;
  ripple.duration = spawn.duration;
  ripple.maxRadius = spawn.maxRadius;
  ripple.mesh.position.set(spawn.x, RIPPLE_Y, spawn.z);
  ripple.mesh.scale.set(0.05, 0.012, 0.05);
  ripple.mesh.visible = true;
}

export function updateRipples(life: PondLife, elapsed: number): void {
  for (const ripple of life.ripples) {
    if (!ripple.active) {
      ripple.mesh.visible = false;
      continue;
    }
    const t = (elapsed - ripple.start) / Math.max(0.01, ripple.duration);
    if (t >= 1 || t < 0) {
      ripple.active = false;
      ripple.mesh.visible = false;
      continue;
    }
    const eased = 1 - (1 - t) * (1 - t);
    const radius = ripple.maxRadius * (0.25 + 0.75 * eased);
    const thickness = Math.max(0.004, 0.03 * (1 - t));
    ripple.mesh.scale.set(radius * 2, thickness, radius * 2);
    ripple.mesh.visible = true;
  }
}

export function spawnCrumb(life: PondLife, spawn: CrumbSpawn): void {
  const index = life.nextCrumb % life.crumbs.length;
  const crumb = life.crumbs[index];
  if (!crumb) {
    return;
  }
  life.nextCrumb = index + 1;
  crumb.active = true;
  crumb.start = spawn.start;
  crumb.duration = spawn.duration;
  crumb.fromX = spawn.fromX;
  crumb.fromZ = spawn.fromZ;
  crumb.toX = spawn.toX;
  crumb.toZ = spawn.toZ;
  crumb.mesh.visible = false;
}

export function updateCrumbs(life: PondLife, elapsed: number): void {
  for (const crumb of life.crumbs) {
    if (!crumb.active) {
      crumb.mesh.visible = false;
      continue;
    }
    if (elapsed < crumb.start) {
      crumb.mesh.visible = false;
      continue;
    }
    const t = (elapsed - crumb.start) / Math.max(0.01, crumb.duration);
    if (t >= 1) {
      crumb.active = false;
      crumb.mesh.visible = false;
      spawnRipple(life, {
        x: crumb.toX,
        z: crumb.toZ,
        elapsed,
        maxRadius: 0.38,
        duration: 0.8,
      });
      continue;
    }
    const x = crumb.fromX + (crumb.toX - crumb.fromX) * t;
    const z = crumb.fromZ + (crumb.toZ - crumb.fromZ) * t;
    const y =
      CRUMB_START_Y +
      (CRUMB_LAND_Y - CRUMB_START_Y) * t +
      Math.sin(Math.PI * t) * 0.22;
    crumb.mesh.position.set(x, y, z);
    crumb.mesh.rotation.x = t * 6;
    crumb.mesh.visible = true;
  }
}

export function spawnFeed(life: PondLife, spawn: FeedSpawn): void {
  const targets = pickCrumbTargets(
    { x: spawn.originX, z: spawn.originZ },
    spawn.count,
    spawn.serial,
  );
  convergeFishOnFeed(life.fishSchool, targets);
  targets.forEach((target, index) => {
    spawnCrumb(life, {
      fromX: spawn.originX,
      fromZ: spawn.originZ,
      toX: target.x,
      toZ: target.z,
      start: spawn.elapsed + index * 0.085,
      duration: 0.5 + (index % 3) * 0.07,
    });
  });
  spawnRipple(life, {
    x: spawn.originX + 0.5,
    z: spawn.originZ,
    elapsed: spawn.elapsed + 0.2,
    maxRadius: 0.5,
    duration: 0.9,
  });
}
