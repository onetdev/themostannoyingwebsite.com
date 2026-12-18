import type { Mesh } from 'ogl';
import {
  type GameState,
  getDerivedStats,
  getFrontCustomer,
  type PurchaseStation,
  type Vec2,
} from '../game';
import type {
  createCoop,
  createKitchen,
  createMarket,
  createQueueStand,
  createWorker,
} from './buildings';
import { type CustomerPool, syncCustomers } from './customers';
import { type EggFlights, pendingEggs } from './egg-flights';
import { updateEggStack } from './egg-stack';
import { type EmployeeViews, syncEmployees } from './employees';
import type { Materials } from './materials';
import { updateProgressBar } from './progress';
import { type StationLabel, type StationViews, syncStations } from './stations';
import { updateZzzIndicator } from './zzz';

type CoopView = ReturnType<typeof createCoop>;
type KitchenView = ReturnType<typeof createKitchen>;
type MarketView = ReturnType<typeof createMarket>;
type QueueStandView = ReturnType<typeof createQueueStand>;
type WorkerView = ReturnType<typeof createWorker>;

export interface SceneViews {
  coops: CoopView[];
  kitchen: KitchenView;
  market: MarketView;
  stand: QueueStandView;
  worker: WorkerView;
  customers: CustomerPool;
  employees: EmployeeViews;
  stations: StationViews;
  flights: EggFlights;
  marker: Mesh;
  materials: Materials;
}

function syncCoops(coops: CoopView[], state: GameState) {
  const derived = getDerivedStats(state.upgrades);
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
    const visibleChickens = Math.max(0, Math.min(3, data.hens));
    coop.chickens.forEach((bird, birdIndex) => {
      bird.visible = birdIndex < visibleChickens;
      bird.position.y =
        1.66 + Math.sin(state.elapsed * 3 + index + birdIndex) * 0.03;
    });
    updateEggStack(coop.eggStack, data.eggs);

    const isFull = data.eggs >= derived.coopCapacity;
    const isLaying = !isFull && data.hens > 0;
    const progress = isFull
      ? 1
      : isLaying
        ? data.layTimer / (derived.coopLayInterval / data.hens)
        : 0;
    updateProgressBar(coop.progress, progress, {
      elapsed: state.elapsed,
      state: isFull ? 'full' : isLaying ? 'progress' : 'idle',
    });
  });
}

function syncMarket(market: MarketView, state: GameState) {
  const front = getFrontCustomer(state.market);
  updateEggStack(market.eggStack, front ? front.remaining : 0);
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

function syncMarker(marker: Mesh, target: Vec2 | null) {
  if (!target) {
    marker.visible = false;
    return;
  }
  marker.visible = true;
  marker.position.set(target.x, 0.03, target.z);
}

export interface SyncOptions {
  formatStation?: (station: PurchaseStation) => StationLabel;
}

function defaultStationLabel(station: PurchaseStation): StationLabel {
  const symbol =
    station.kind === 'plot'
      ? `Coop ${Number(station.id.replace('plot-', '')) + 1}`
      : station.kind === 'automation'
        ? 'Hire'
        : station.kind === 'hen'
          ? 'Hen'
          : station.id.replace('upgrade-', '');
  const title = symbol.charAt(0).toUpperCase() + symbol.slice(1);
  return {
    title,
    cost: `$${Math.ceil(station.cost).toLocaleString('en-US')}`,
  };
}

export function syncSceneViews(
  views: SceneViews,
  state: GameState,
  options: SyncOptions = {},
) {
  const {
    coops,
    kitchen,
    market,
    stand,
    worker,
    customers,
    employees,
    stations,
    flights,
    marker,
    materials,
  } = views;
  const derived = getDerivedStats(state.upgrades);
  const workerPending = pendingEggs(flights, 'worker');

  worker.group.position.set(state.worker.x, 0, state.worker.z);
  worker.group.rotation.y = state.worker.facing;

  syncCoops(coops, state);
  syncMarket(market, state);
  syncStand(stand, state);
  syncCustomers(customers, state, materials);
  syncEmployees(employees, state);
  syncStations(stations, state, options.formatStation ?? defaultStationLabel);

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
  kitchen.fire.visible = state.kitchen.raw > 0;
  kitchen.fire.scale.y = 0.4 + Math.abs(Math.sin(state.elapsed * 5)) * 0.25;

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
