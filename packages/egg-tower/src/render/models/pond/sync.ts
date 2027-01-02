import type { GameState, SimulationEvent } from '#/game';
import { DUCK_CRUISE_SPEED, stepDuckSwim } from '#/render/actors/duck-swim';
import { stepFishSchool } from '#/render/actors/fish-school';
import { drawSquircleLabel } from '#/render/core/draw-sprite';
import { refreshCanvasSprite } from '#/render/core/textures';
import { spawnFeed, spawnRipple, updateCrumbs, updateRipples } from './fx';
import type { PondFeedLabel, PondLife } from './types';

const DUCK_WAKE_INTERVAL = 0.45;

function syncDuck(
  life: PondLife,
  state: GameState,
  elapsed: number,
  deltaSeconds: number,
): void {
  const visible = state.purchases.duck >= 1;
  life.duck.visible = visible;
  if (!visible) {
    return;
  }
  const pierBuilt = state.purchases.pier >= 1;
  life.duckState = stepDuckSwim(
    life.duckState,
    deltaSeconds,
    pierBuilt,
    elapsed + 0.37,
  );
  const duck = life.duckState;
  const speedRatio = Math.min(1, duck.speed / DUCK_CRUISE_SPEED);
  const bob = Math.sin(elapsed * 3.2 + 0.6) * (0.011 + speedRatio * 0.01);
  const duckGroup = life.duck;
  duckGroup.position.set(duck.x, 0.03 + bob, duck.z);
  duckGroup.rotation.y = duck.heading;
  duckGroup.rotation.z = Math.sin(elapsed * 2.1) * 0.05 * speedRatio;
  if (speedRatio > 0.35) {
    life.wakeTimer -= deltaSeconds;
    if (life.wakeTimer <= 0) {
      life.wakeTimer = DUCK_WAKE_INTERVAL;
      spawnRipple(life, {
        x: duck.x - Math.sin(duck.heading) * 0.34,
        z: duck.z - Math.cos(duck.heading) * 0.34,
        elapsed,
        maxRadius: 0.28,
        duration: 0.75,
      });
    }
  }
}

function syncFish(
  life: PondLife,
  state: GameState,
  elapsed: number,
  deltaSeconds: number,
): void {
  const visible = state.purchases.fish >= 1;
  if (!visible) {
    for (const mesh of life.fish) {
      mesh.visible = false;
    }
    return;
  }
  stepFishSchool(life.fishSchool, deltaSeconds, state.purchases.pier >= 1);
  life.fish.forEach((mesh, index) => {
    const fish = life.fishSchool[index];
    if (!fish) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.position.set(
      fish.x,
      0.072 + Math.sin(elapsed * 4.2 + fish.phase) * 0.006,
      fish.z,
    );
    mesh.rotation.y = fish.heading;
  });
}

function syncFeedLabel(
  life: PondLife,
  state: GameState,
  label: PondFeedLabel | undefined,
): void {
  const visible = state.purchases.pier >= 1 && state.purchases.fish >= 1;
  life.feedLabel.group.visible = visible;
  if (!visible || !label) {
    return;
  }
  const locked = state.worker.carriedWheat < 1 || state.pondFeed.cooldown > 0;
  refreshCanvasSprite(
    life.feedLabel.sprite,
    () =>
      drawSquircleLabel(life.feedLabel.canvas, {
        title: label.title,
        cost: label.cost,
        locked,
        lockedLabel: label.lockedLabel,
      }),
    `${label.title}|${label.cost}|${label.lockedLabel}|${locked}`,
  );
}

export interface PondLifeSyncOptions {
  state: GameState;
  events: readonly SimulationEvent[];
  elapsed: number;
  deltaSeconds: number;
  feedLabel?: PondFeedLabel;
}

/** Advances and renders every pond creature, crumb and splash. */
export function syncPondLife(
  life: PondLife,
  options: PondLifeSyncOptions,
): void {
  const { state, events, elapsed, deltaSeconds, feedLabel } = options;
  for (const event of events) {
    if (event.type !== 'pond-fed') {
      continue;
    }
    life.feedSerial += 1;
    spawnFeed(life, {
      originX: event.x,
      originZ: event.z,
      count: event.count,
      elapsed,
      serial: life.feedSerial,
    });
  }
  syncDuck(life, state, elapsed, deltaSeconds);
  syncFish(life, state, elapsed, deltaSeconds);
  updateCrumbs(life, elapsed);
  updateRipples(life, elapsed);
  syncFeedLabel(life, state, feedLabel);
}
