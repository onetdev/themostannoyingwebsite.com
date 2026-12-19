import type { Mesh } from 'ogl';
import {
  type GameState,
  getCoopEggCapacity,
  getCoopLayInterval,
  getDerivedStats,
  type PurchaseStation,
  type Vec2,
} from '../game';
import type {
  createCoop,
  createKitchen,
  createQueueStand,
  createWorker,
} from './buildings';
import { syncWorkerFigure } from './buildings';
import { COOP_CHICKEN_Y, COOP_YARD_ROAM } from './coop-model';
import { type CustomerPool, syncCustomers } from './customers';
import { type EggFlights, pendingEggs } from './egg-flights';
import { updateEggStack } from './egg-stack';
import { type EmployeeViews, syncEmployees } from './employees';
import type { Materials } from './materials';
import { updateProgressBar } from './progress';
import { type SkyscraperView, syncSkyscraper } from './skyscraper';
import { type StationLabel, type StationViews, syncStations } from './stations';
import { syncWeasels, type WeaselPool } from './weasels';
import { updateZzzIndicator } from './zzz';

type CoopView = ReturnType<typeof createCoop>;
type KitchenView = ReturnType<typeof createKitchen>;
type QueueStandView = ReturnType<typeof createQueueStand>;
type WorkerView = ReturnType<typeof createWorker>;

export interface SceneViews {
  coops: CoopView[];
  kitchen: KitchenView;
  stand: QueueStandView;
  worker: WorkerView;
  customers: CustomerPool;
  employees: EmployeeViews;
  stations: StationViews;
  flights: EggFlights;
  marker: Mesh;
  weasels: WeaselPool;
  skyscraper: SkyscraperView;
  materials: Materials;
}

function syncCoops(coops: CoopView[], state: GameState) {
  coops.forEach((coop, index) => {
    const data = state.coops[index];
    if (!data) {
      coop.group.visible = false;
      return;
    }
    coop.group.visible = true;
    coop.body.visible = data.unlocked;
    if (!data.unlocked) {
      updateProgressBar(coop.progress, 0, {
        elapsed: state.elapsed,
        state: 'idle',
      });
      return;
    }
    // Coop models are cumulative: base tier plus higher-tier additions.
    coop.modelTiers.forEach((tier, index) => {
      tier.visible = index === 0 || data.quotaLevel > index;
    });
    const visibleChickens = Math.max(
      0,
      Math.min(coop.chickens.length, data.hens),
    );
    coop.chickens.forEach((bird, birdIndex) => {
      const visible = birdIndex < visibleChickens;
      bird.visible = visible;
      if (!visible) {
        return;
      }
      // Each chicken wanders the open yard on its own slow loop.
      const phase = state.elapsed * 0.55 + index * 1.7 + birdIndex * 2.3;
      const roamX = Math.sin(phase) * 0.62;
      const roamZ = Math.sin(phase * 1.31 + birdIndex) * 0.32;
      bird.position.x = Math.min(
        Math.max(roamX, COOP_YARD_ROAM.minX),
        COOP_YARD_ROAM.maxX,
      );
      bird.position.z = Math.min(
        Math.max(roamZ + 0.36, COOP_YARD_ROAM.minZ),
        COOP_YARD_ROAM.maxZ,
      );
      bird.position.y =
        COOP_CHICKEN_Y +
        Math.abs(Math.sin(state.elapsed * 4 + index + birdIndex)) * 0.035;
      bird.rotation.y = Math.cos(phase * 1.2) * 0.7;
    });
    updateEggStack(coop.eggStack, data.eggs);
    const eggCapacity = getCoopEggCapacity(data.storageLevel);
    const layInterval = getCoopLayInterval();

    const isFull = data.eggs >= eggCapacity;
    const isLaying = !isFull && data.hens > 0;
    const progress = isFull
      ? 1
      : isLaying
        ? data.layTimer / (layInterval / data.hens)
        : 0;
    updateProgressBar(coop.progress, progress, {
      elapsed: state.elapsed,
      state: isFull ? 'full' : isLaying ? 'progress' : 'idle',
    });
  });
}

function syncStand(stand: QueueStandView, state: GameState) {
  const { raw, cooked } = state.market.stand;
  updateEggStack(stand.rawStack, raw);
  updateEggStack(stand.cookedStack, cooked, true);
  const derived = getDerivedStats(state.upgrades);
  const isFull = raw + cooked >= derived.queueStandCapacity;
  const isEmpty = raw + cooked <= 0;
  updateProgressBar(
    stand.progress,
    (raw + cooked) / Math.max(derived.queueStandCapacity, 1),
    {
      elapsed: state.elapsed,
      state: isFull ? 'full' : isEmpty ? 'idle' : 'progress',
    },
  );
}

function updateBarnSmoke(
  puffs: KitchenView['smoke'],
  elapsed: number,
  active: boolean,
): void {
  puffs.forEach((puff, index) => {
    if (!active) {
      puff.visible = false;
      return;
    }
    const phase = (((elapsed * 0.35 + index / puffs.length) % 1) + 1) % 1;
    puff.visible = true;
    puff.position.set(
      0.62 + Math.sin(phase * Math.PI * 2) * 0.12,
      3.45 + phase * 0.95,
      -0.95 + Math.cos(phase * Math.PI * 2) * 0.08,
    );
    const scale = 0.18 + phase * 0.42;
    puff.scale.set(scale, scale, scale);
  });
}

function syncMarker(marker: Mesh, target: Vec2 | null) {
  if (!target) {
    marker.visible = false;
    return;
  }
  marker.visible = true;
  marker.position.set(target.x, 0.03, target.z);
}

export interface SyncOptions {
  formatStation: (station: PurchaseStation) => StationLabel;
}

export function syncSceneViews(
  views: SceneViews,
  state: GameState,
  options: SyncOptions,
) {
  const {
    coops,
    kitchen,
    stand,
    worker,
    customers,
    employees,
    stations,
    flights,
    marker,
    weasels,
    skyscraper,
    materials,
  } = views;
  const derived = getDerivedStats(state.upgrades);
  const workerPending = pendingEggs(flights, 'worker');

  worker.group.position.set(state.worker.x, 0, state.worker.z);
  worker.group.rotation.y = state.worker.facing;
  syncWorkerFigure(worker, state.elapsed, state.worker.isMoving);

  syncCoops(coops, state);
  // Barn tiers are cumulative: base barn plus additions at higher levels.
  kitchen.modelTiers.forEach((tier, index) => {
    tier.visible = index === 0 || state.upgrades.kitchen > index;
  });
  syncStand(stand, state);
  syncCustomers(customers, state, materials);
  syncEmployees(employees, state);
  syncStations(stations, state, options.formatStation);
  syncWeasels(weasels, state);
  syncSkyscraper(skyscraper, state.skyscraperLevel);

  const kitchenRawVisible = Math.max(
    0,
    state.kitchen.raw - pendingEggs(flights, 'kitchenRaw'),
  );
  const kitchenCookedVisible = Math.max(
    0,
    state.kitchen.cooked - pendingEggs(flights, 'kitchenCooked'),
  );
  updateEggStack(kitchen.rawStack, kitchenRawVisible);
  updateEggStack(kitchen.cookedStack, kitchenCookedVisible, true);
  const isBarnCooking = state.kitchen.raw > 0;
  kitchen.fire.visible = isBarnCooking;
  kitchen.fire.scale.set(
    0.18 + Math.abs(Math.sin(state.elapsed * 5)) * 0.04,
    0.26 + Math.abs(Math.sin(state.elapsed * 5)) * 0.08,
    0.24,
  );
  updateBarnSmoke(kitchen.smoke, state.elapsed, isBarnCooking);

  const isOutputFull = state.kitchen.cooked >= derived.kitchenCookedCapacity;
  const isCooking = state.kitchen.raw > 0 && !isOutputFull;
  updateProgressBar(
    kitchen.progress,
    isOutputFull
      ? 1
      : isCooking
        ? state.kitchen.cookTimer / derived.cookDuration
        : 0,
    {
      elapsed: state.elapsed,
      state: isOutputFull ? 'full' : isCooking ? 'progress' : 'idle',
    },
  );
  updateZzzIndicator(kitchen.zzz, state.elapsed, !isCooking && !isOutputFull);

  updateEggStack(
    worker.carried,
    Math.max(
      0,
      state.worker.carriedRaw + state.worker.carriedCooked - workerPending,
    ),
  );
  syncMarker(marker, state.worker.target);
}
