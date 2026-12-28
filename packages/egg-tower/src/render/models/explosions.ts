import * as THREE from 'three';
import type { ExplosionState, GameState } from '#/game';
import { addMesh } from '#/render/core/mesh';
import type { FarmWorld } from '#/render/core/world';

export interface ExplosionPool {
  bursts: ExplosionBurst[];
  startTimes: Map<number, number>;
}

interface ExplosionBurst {
  root: THREE.Group;
  core: THREE.Mesh;
  ring: THREE.Mesh;
  shards: THREE.Mesh[];
  start: number;
  active: boolean;
}

const POOL_SIZE = 8;
const DURATION = 0.65;
const SHARD_COUNT = 6;

function createBurst(world: FarmWorld): ExplosionBurst {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  world.scene.add(root);
  root.visible = false;
  const core = addMesh(gl, {
    parent: root,
    geometry: geometries.sphere,
    program: materials.explosionCore,
    position: [0, 0.8, 0],
    scale: [0.2, 0.2, 0.2],
  });
  const ring = addMesh(gl, {
    parent: root,
    geometry: geometries.sphere,
    program: materials.explosionOuter,
    position: [0, 0.5, 0],
    scale: [0.4, 0.12, 0.4],
  });
  const shards: THREE.Mesh[] = [];
  for (let index = 0; index < SHARD_COUNT; index += 1) {
    shards.push(
      addMesh(gl, {
        parent: root,
        geometry: geometries.box,
        program: materials.explosionOuter,
        position: [0, 0.7, 0],
        scale: [0.16, 0.16, 0.16],
      }),
    );
  }
  return { root, core, ring, shards, start: 0, active: false };
}

export function createExplosionPool(world: FarmWorld): ExplosionPool {
  const bursts: ExplosionBurst[] = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    bursts.push(createBurst(world));
  }
  return { bursts, startTimes: new Map() };
}

function nextBurst(pool: ExplosionPool): ExplosionBurst {
  return (
    pool.bursts.find((burst) => !burst.active) ??
    pool.bursts.reduce((oldest, burst) =>
      burst.start < oldest.start ? burst : oldest,
    )
  );
}

function spawnBurst(
  pool: ExplosionPool,
  explosion: ExplosionState,
  elapsed: number,
): void {
  const burst = nextBurst(pool);
  burst.root.position.set(explosion.x, 0, explosion.z);
  burst.root.visible = true;
  burst.start = elapsed;
  burst.active = true;
}

function updateBurst(burst: ExplosionBurst, elapsed: number): void {
  if (!burst.active) {
    burst.root.visible = false;
    return;
  }
  const t = (elapsed - burst.start) / DURATION;
  if (t >= 1 || t < 0) {
    burst.active = false;
    burst.root.visible = false;
    return;
  }
  const grow = 1 + t * 2.2;
  const fade = 1 - t;
  burst.root.visible = true;
  const coreSize = 0.3 * grow * fade + 0.05;
  burst.core.scale.set(coreSize, coreSize, coreSize);
  burst.core.position.y = 0.7 + t * 0.5;
  burst.ring.scale.set(0.5 * grow, 0.1 * fade + 0.02, 0.5 * grow);
  burst.ring.position.y = 0.25 + t * 0.1;
  burst.shards.forEach((shard, index) => {
    const angle = (index / SHARD_COUNT) * Math.PI * 2 + t * 1.5;
    const radius = 0.25 + t * 1.3;
    shard.position.set(
      Math.cos(angle) * radius,
      0.5 + Math.sin(t * Math.PI) * 1.1 + (index % 2) * 0.2,
      Math.sin(angle) * radius,
    );
    const size = Math.max(0.01, 0.18 * fade);
    shard.scale.set(size, size, size);
    shard.rotation.set(t * 4 + index, t * 3, index);
  });
}

/**
 * Spawns visual bursts for newly appeared explosions and animates the pool.
 * Explosions only exist for a moment; the simulation prunes them on the next
 * steps, so the pool remembers the ones it already showed until they vanish.
 */
export function syncExplosions(pool: ExplosionPool, state: GameState): void {
  const liveIds = new Set<number>();
  for (const explosion of state.explosions) {
    liveIds.add(explosion.id);
    if (pool.startTimes.has(explosion.id)) {
      continue;
    }
    pool.startTimes.set(explosion.id, state.elapsed);
    spawnBurst(pool, explosion, state.elapsed);
  }
  for (const id of [...pool.startTimes.keys()]) {
    if (!liveIds.has(id)) {
      pool.startTimes.delete(id);
    }
  }
  for (const burst of pool.bursts) {
    updateBurst(burst, state.elapsed);
  }
}
