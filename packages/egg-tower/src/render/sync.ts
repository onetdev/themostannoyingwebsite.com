import type * as THREE from 'three';
import { weaselsConfig } from '#/config';
import type { GameState, PurchaseStation, Vec2, WeaselState } from '#/game';
import {
  getCoopEggCapacityForPurchases,
  getCoopLayInterval,
  getDerivedStats,
} from '#/game/derived-stats';
import {
  type ChickenWanderState,
  createChickenWander,
  stepChickenWander,
} from './actors/chicken-wander';
import { type CustomerPool, syncCustomers } from './actors/customers';
import { type EggFlights, pendingEggs } from './actors/egg-flights';
import { type EmployeeViews, syncEmployees } from './actors/employees';
import { updateZzzIndicator } from './actors/zzz';
import { updateProgressBar } from './core/progress';
import type {
  createCoop,
  createKitchen,
  createQueueStand,
  createWorker,
  TrashBin,
} from './models/buildings';
import { syncWorkerFigure } from './models/buildings';
import {
  type BakeryView,
  type DairyView,
  type SiloView,
  syncBakery,
  syncBakeryBars,
  syncDairy,
  syncDairyBars,
  syncSilo,
  syncWheatField,
  type WheatFieldView,
} from './models/buildings-farm';
import { COOP_CHICKEN_Y, COOP_YARD_ROAM } from './models/coop-model';
import { type DataCenterView, syncDataCenter } from './models/datacenter';
import { updateEggStack } from './models/egg-stack';
import { type ExplosionPool, syncExplosions } from './models/explosions';
import { type LampsView, syncLamps } from './models/lamps';
import type { StationLabel } from './models/station-label';
import { type StationViews, syncStations } from './models/stations';
import {
  getDairyMilkingStatus,
  getProcessingBarStatuses,
  getWheatHandPickStatus,
} from './models/status-bars';
import { syncTruck, type TruckView } from './models/truck';
import { syncUfo, type UfoView } from './models/ufo';
import { syncColdCellarChurnBar } from './models/upgrade-props';
import { syncWeasels, type WeaselPool } from './models/weasels';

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
  marker: THREE.Mesh;
  weasels: WeaselPool;
  ufo: UfoView;
  explosions: ExplosionPool;
  trashBin: TrashBin;
  dataCenter: DataCenterView;
  silo: SiloView;
  dairy: DairyView;
  bakery: BakeryView;
  wheatField: WheatFieldView;
  truck: TruckView;
  lamps: LampsView;
}

export interface SceneRuntime {
  chickens: Map<string, ChickenWanderState[]>;
}

export function createSceneRuntime(): SceneRuntime {
  return { chickens: new Map() };
}

function getChickenStates(
  runtime: SceneRuntime,
  coopId: string,
  count: number,
): ChickenWanderState[] {
  const existing = runtime.chickens.get(coopId);
  if (existing && existing.length >= count) {
    return existing;
  }
  const next = existing ? [...existing] : [];
  for (let index = next.length; index < count; index += 1) {
    next.push(createChickenWander(index, COOP_YARD_ROAM));
  }
  runtime.chickens.set(coopId, next);
  return next;
}

export interface ChickenSyncContext {
  coopIndex: number;
  coopX: number;
  coopZ: number;
  elapsed: number;
  visibleChickens: number;
  raid: { weasel: WeaselState; henIndex: number; dragging: boolean } | null;
}

export function syncChicken(
  bird: THREE.Group,
  chicken: ChickenWanderState | undefined,
  birdIndex: number,
  {
    coopIndex,
    coopX,
    coopZ,
    elapsed,
    visibleChickens,
    raid,
  }: ChickenSyncContext,
): void {
  const isGrabbed = raid?.henIndex === birdIndex;
  const visible =
    birdIndex < visibleChickens &&
    !(isGrabbed && raid?.dragging && raid.weasel.phase === 'retreating');
  bird.visible = visible;
  if (!visible || !chicken) {
    return;
  }
  // Chickens are mounted under the coop root, so their wander coordinates are
  // already local to the yard center.
  bird.position.x = chicken.x;
  bird.position.z = chicken.z;
  bird.position.y =
    COOP_CHICKEN_Y +
    Math.abs(Math.sin(elapsed * 6 + coopIndex + birdIndex)) * 0.025;
  bird.rotation.y = chicken.heading;
  bird.scale.setScalar(1);
  if (isGrabbed && raid) {
    applyChickenRaid(bird, {
      chicken,
      coopX,
      coopZ,
      raid: raid.weasel,
      dragging: raid.dragging,
    });
  }
}

interface ChickenRaidOptions {
  chicken: ChickenWanderState;
  coopX: number;
  coopZ: number;
  raid: WeaselState;
  dragging: boolean;
}

function applyChickenRaid(
  bird: THREE.Group,
  { chicken, coopX, coopZ, raid, dragging }: ChickenRaidOptions,
): void {
  // The weasel lives in world coordinates; the chicken is a child of the coop
  // root, so convert the burrow point into coop-local space.
  const raidX = raid.x - coopX;
  const raidZ = raid.z - coopZ;
  const facing = Math.atan2(raidX - chicken.x, raidZ - chicken.z);
  if (raid.phase === 'digging') {
    // Startled little hop in place while the ground rumbles under it.
    bird.position.y += Math.abs(Math.sin(raid.phaseTimer * 18)) * 0.06;
    bird.rotation.y = facing;
    return;
  }
  if (raid.phase !== 'grabbing' || !dragging) {
    return;
  }
  const pull = Math.min(
    1,
    Math.max(0, raid.phaseTimer / weaselsConfig.grabSeconds),
  );
  const ease = pull * pull * (3 - 2 * pull);
  bird.position.x = chicken.x + (raidX - chicken.x) * ease;
  bird.position.z = chicken.z + (raidZ - chicken.z) * ease;
  bird.position.y = COOP_CHICKEN_Y + (-0.35 - COOP_CHICKEN_Y) * ease;
  bird.rotation.y = facing;
  bird.scale.setScalar(1 - 0.4 * ease);
}

function findCoopRaid(
  weasels: readonly WeaselState[],
  coopIndex: number,
  state: GameState,
): { weasel: WeaselState; henIndex: number; dragging: boolean } | null {
  const coop = state.coops[coopIndex];
  if (!coop) {
    return null;
  }
  for (const weasel of weasels) {
    if (
      weasel.targetCoop === coopIndex &&
      (weasel.phase === 'digging' ||
        weasel.phase === 'grabbing' ||
        weasel.phase === 'retreating')
    ) {
      // Mirror `eatHen`: god mode and the protected-hens rule keep the targeted
      // hen safe, so the visual only drags the hen when the sim will eat it.
      const protectedHens = getDerivedStats(
        state.purchases,
      ).weaselProtectedHens;
      const willEat =
        !state.cheats.godMode &&
        (weasel.phase === 'grabbing' ? coop.hens > protectedHens : weasel.ate);
      return { weasel, henIndex: weasel.targetHen, dragging: willEat };
    }
  }
  return null;
}

function syncCoops(
  coops: CoopView[],
  state: GameState,
  runtime: SceneRuntime,
  deltaSeconds: number,
) {
  // Single large coop: extra views from the layout array stay hidden.
  coops.forEach((coop, index) => {
    if (index > 0) {
      coop.group.visible = false;
      return;
    }
    const data = state.coops[0];
    if (!data?.unlocked) {
      coop.group.visible = false;
      return;
    }
    coop.group.visible = true;
    coop.body.visible = true;
    syncCoopBody({
      coop,
      data,
      index: 0,
      state,
      runtime,
      deltaSeconds,
    });
    syncCoopProgress(coop, data, state);
  });
}

interface CoopBodyContext {
  coop: CoopView;
  data: GameState['coops'][number];
  index: number;
  state: GameState;
  runtime: SceneRuntime;
  deltaSeconds: number;
}

function syncCoopBody({
  coop,
  data,
  index,
  state,
  runtime,
  deltaSeconds,
}: CoopBodyContext): void {
  // Coop tiers are authored GLB variants selected by `quotaLevel`; the coop
  // root is always visible for the single v4 coop.
  const visibleChickens = Math.max(
    0,
    Math.min(coop.chickens.length, data.hens),
  );
  const states = getChickenStates(runtime, data.id, coop.chickens.length);
  states.forEach((chicken, birdIndex) => {
    states[birdIndex] = stepChickenWander(
      chicken,
      deltaSeconds,
      COOP_YARD_ROAM,
      state.elapsed + index * 1.3 + birdIndex * 0.7,
    );
  });
  // If a weasel is raiding this coop, the targeted hen is snatched at the
  // burrow: it freezes while the weasel surfaces and is dragged underground.
  const chickenContext: ChickenSyncContext = {
    coopIndex: index,
    coopX: data.x,
    coopZ: data.z,
    elapsed: state.elapsed,
    visibleChickens,
    raid: findCoopRaid(state.weasels, index, state),
  };
  coop.chickens.forEach((bird, birdIndex) => {
    syncChicken(bird, states[birdIndex], birdIndex, chickenContext);
  });
  updateEggStack(coop.eggStack, data.eggs, false, data.rotten);
}

function syncCoopProgress(
  coop: CoopView,
  data: GameState['coops'][number],
  state: GameState,
): void {
  const eggCapacity = getCoopEggCapacityForPurchases(state.purchases);
  const layInterval = getCoopLayInterval();
  const isFull = data.eggs + data.rotten >= eggCapacity;
  const fed = state.buildings.silo.wheat > 0;
  const isLaying = !isFull && data.hens > 0 && fed;
  const progress = isFull
    ? 1
    : isLaying
      ? data.layTimer / (layInterval / data.hens)
      : 0;
  updateProgressBar(coop.progress, progress, {
    elapsed: state.elapsed,
    state: isFull ? 'full' : isLaying ? 'progress' : 'idle',
  });
}

function syncStand(stand: QueueStandView, state: GameState) {
  const { raw, cooked, rawRotten, cookedRotten } = state.market.stand;
  updateEggStack(stand.rawStack, raw, false, rawRotten);
  updateEggStack(stand.cookedStack, cooked, true, cookedRotten);
  const derived = getDerivedStats(state.purchases);
  const total = raw + cooked + rawRotten + cookedRotten;
  const isFull = total >= derived.queueStandCapacity;
  const isEmpty = total <= 0;
  updateProgressBar(
    stand.progress,
    total / Math.max(derived.queueStandCapacity, 1),
    {
      elapsed: state.elapsed,
      state: isFull ? 'full' : isEmpty ? 'idle' : 'progress',
    },
  );
}

function updateBarnSmoke(
  smoke: KitchenView['smoke'],
  elapsed: number,
  active: boolean,
): void {
  // Puffs are positioned relative to the GLB `chimneySmoke` anchor.
  const puffs = smoke.puffs;
  puffs.forEach((puff, index) => {
    if (!active) {
      puff.visible = false;
      return;
    }
    const phase = (((elapsed * 0.35 + index / puffs.length) % 1) + 1) % 1;
    puff.visible = true;
    puff.position.set(
      Math.sin(phase * Math.PI * 2) * 0.12,
      phase * 0.95,
      Math.cos(phase * Math.PI * 2) * 0.08,
    );
    const scale = 0.18 + phase * 0.42;
    puff.scale.set(scale, scale, scale);
  });
}

function syncTrashBin(bin: TrashBin, state: GameState): void {
  // The lid jiggles whenever the bin is being used (worker or trash helper).
  // The authored GLB lid carries its own resting tilt, captured at bind time.
  const wobble = Math.sin(state.elapsed * 9) * 0.04;
  const baseTilt =
    (bin.lid.userData.eggTowerBaseTilt as number | undefined) ?? 0.28;
  bin.lid.rotation.z = baseTilt + wobble;
}

function syncMarker(marker: THREE.Mesh, target: Vec2 | null) {
  if (!target) {
    marker.visible = false;
    return;
  }
  marker.visible = true;
  marker.position.set(target.x, 0.03, target.z);
}

/** Syncs the saucer and the cattle-area cows, lifting the targeted cow into the beam. */
function syncDairyAndUfo(
  dairy: DairyView,
  ufo: UfoView,
  state: GameState,
): void {
  syncUfo(ufo, state.ufo, state.elapsed, state.cheats.godMode);
  const abduction =
    state.ufo?.phase === 'beaming' && ufo.pose && state.ufo.targetCow >= 0
      ? { cowIndex: state.ufo.targetCow, lift: ufo.pose.lift }
      : null;
  syncDairy(dairy, {
    built: state.purchases['cattle-area'] >= 1,
    cows: state.buildings.dairy.cows,
    milk: state.buildings.dairy.milk,
    elapsed: state.elapsed,
    abduction,
  });
}

function resolveVehicleLightness(
  nightness: number,
  options: SyncOptions,
): number {
  return options.vehicleLightness ?? nightness;
}

export interface SyncOptions {
  formatStation: (station: PurchaseStation) => StationLabel;
  runtime?: SceneRuntime;
  deltaSeconds?: number;
  /** 0 = daytime, 1 = deep night; drives data-center LEDs and street lamps. */
  nightness?: number;
  /** 0 = bright day (vehicle lights off), 1 = night; drives vehicle lights. */
  vehicleLightness?: number;
}

export function syncSceneViews(
  views: SceneViews,
  state: GameState,
  options: SyncOptions,
) {
  const runtime = options.runtime ?? createSceneRuntime();
  const deltaSeconds = options.deltaSeconds ?? 0;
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
    ufo,
    explosions,
    dataCenter,
    silo,
    dairy,
    bakery,
    wheatField,
    truck,
    lamps,
    trashBin,
  } = views;
  const derived = getDerivedStats(state.purchases);
  const workerPending = pendingEggs(flights, 'worker');

  worker.group.position.set(state.worker.x, 0, state.worker.z);
  worker.group.rotation.y = state.worker.facing;
  syncWorkerFigure(worker, state.elapsed, state.worker.isMoving);

  syncCoops(coops, state, runtime, deltaSeconds);
  // Barn exists only once its plot is purchased; its tier is picked by the
  // GLB binding from `upgrades.kitchen`.
  kitchen.group.visible = state.purchases.barn >= 1;
  syncSilo(silo, true, state.buildings.silo.wheat);
  syncDairyAndUfo(dairy, ufo, state);
  const processingBars = getProcessingBarStatuses(state);
  syncDairyBars(
    dairy,
    state.purchases['cattle-area'] >= 1,
    { milk: getDairyMilkingStatus(state) },
    state.elapsed,
  );
  const isBakeryActive =
    state.purchases.bakery >= 1 &&
    (state.kitchen.millTimer > 0 || state.kitchen.bakeTimer > 0);
  syncBakery(
    bakery,
    state.purchases.bakery >= 1,
    isBakeryActive,
    state.elapsed,
  );
  syncBakeryBars(
    bakery,
    state.purchases.bakery >= 1,
    {
      mill: processingBars.mill,
      bake: processingBars.bake,
    },
    state.elapsed,
  );
  syncWheatField(
    wheatField,
    state.buildings.wheatField.map((clump) => clump.regrowTimer),
    state.elapsed,
    getWheatHandPickStatus(state),
  );
  syncWorkerScytheAndWheat(worker, state);
  syncStand(stand, state);
  syncTrashBin(trashBin, state);
  syncCustomers(customers, state);
  syncEmployees(employees, state);
  syncStations(stations, state, options.formatStation);
  syncColdCellarChurnBar(
    stations.upgradeProps,
    processingBars.churn,
    state.elapsed,
  );
  syncWeasels(weasels, state);
  syncExplosions(explosions, state);
  const nightness = options.nightness ?? 0;
  syncDataCenter(
    dataCenter,
    state.purchases['data-center'],
    state.elapsed,
    nightness,
  );
  syncTruck(truck, state, resolveVehicleLightness(nightness, options));
  syncLamps(lamps, nightness, state.lamps);

  const kitchenRawVisible = Math.max(
    0,
    state.kitchen.raw - pendingEggs(flights, 'kitchenRaw'),
  );
  const kitchenCookedVisible = Math.max(
    0,
    state.kitchen.cooked - pendingEggs(flights, 'kitchenCooked'),
  );
  updateEggStack(
    kitchen.rawStack,
    kitchenRawVisible,
    false,
    state.kitchen.rawRotten,
  );
  updateEggStack(
    kitchen.cookedStack,
    kitchenCookedVisible,
    true,
    state.kitchen.cookedRotten,
  );
  const isBarnCooking = state.purchases.barn >= 1 && state.kitchen.raw > 0;
  kitchen.fire.visible = isBarnCooking;
  // The authored fire mesh is sized from the GLB; its pulse scales the
  // authored base size rather than overwriting it.
  const fireScale = kitchen.fire.scale;
  const base =
    (kitchen.fire.userData.eggTowerBaseScale as THREE.Vector3 | undefined) ??
    fireScale.clone();
  kitchen.fire.userData.eggTowerBaseScale = base;
  const firePulse = Math.abs(Math.sin(state.elapsed * 5));
  fireScale.set(
    base.x * (1 + firePulse * 0.22),
    base.y * (1 + firePulse * 0.3),
    base.z,
  );
  updateBarnSmoke(kitchen.smoke, state.elapsed, isBarnCooking);

  const isOutputFull =
    state.kitchen.cooked + state.kitchen.cookedRotten >=
    derived.kitchenCookedCapacity;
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
  updateZzzIndicator(
    kitchen.zzz,
    state.elapsed,
    state.purchases.barn >= 1 && !isCooking && !isOutputFull,
  );

  updateEggStack(
    worker.carried,
    Math.max(
      0,
      state.worker.carriedRaw + state.worker.carriedCooked - workerPending,
    ),
    false,
    state.worker.carriedRotten,
  );
  syncMarker(marker, state.worker.target);
}

function syncWorkerScytheAndWheat(worker: WorkerView, state: GameState): void {
  worker.scythe.visible = state.purchases.scythe >= 1;
  worker.wheatStack.forEach((sheaf, index) => {
    sheaf.visible = index < Math.floor(state.worker.carriedWheat);
  });
}
