import { type OGLRenderingContext, Raycast, Renderer } from 'ogl';
import {
  FARM_LAYOUT,
  type GameInput,
  type GameState,
  MAX_STEP_SECONDS,
  type PurchaseStation,
  type SimulationEvent,
  stepSimulation,
  type Vec2,
} from '../game';
import {
  createCoop,
  createKitchen,
  createQueueStand,
  createTrashBin,
  createWorker,
} from './buildings';
import { createFollowCamera } from './camera';
import { createCustomerPool } from './customers';
import { getDayNightLighting } from './day-night';
import { createDebugOverlay, syncDebugOverlay } from './debug-overlay';
import { createEggFlights, processEggTransfers } from './egg-flights';
import { createEmployeeViews } from './employees';
import {
  createStaticEnvironment,
  updateStaticEnvironment,
} from './environment';
import { createExplosionPool, syncExplosions } from './explosions';
import {
  createSalePopups,
  spawnSalePopups,
  updateSalePopups,
} from './floating-coins';
import { applyLighting } from './materials';
import { addMesh } from './mesh';
import { createSkyscraper } from './skyscraper';
import { createStationViews, type StationLabel } from './stations';
import { createSceneRuntime, syncSceneViews } from './sync';
import { createTraffic, updateTraffic } from './traffic';
import { createWeaselPool, syncWeasels } from './weasels';
import { createFarmWorld } from './world';

export interface SceneTick {
  state: GameState;
  input: GameInput;
  deltaSeconds: number;
  onPick: (point: Vec2) => void;
}

export interface SceneHandle {
  tick(params: SceneTick): GameState;
  resize(width: number, height: number): void;
  destroy(): void;
}

const UPGRADE_TITLES: Record<string, string> = {
  'upgrade-worker': 'Worker',
  'upgrade-market': 'Market',
  'upgrade-kitchen': 'Kitchen',
  'upgrade-queue': 'Queue',
};

const AUTOMATION_TITLES: Record<string, string> = {
  'automation-autoCollector': 'Picker',
  'automation-autoCook': 'Cook',
  'automation-marketRunner': 'Carrier',
  'automation-autoTrash': 'Trash',
};

export type StationTitleResolver = (station: PurchaseStation) => {
  title: string;
  lockedLabel?: string;
};

export function defaultStationTitle(station: PurchaseStation): {
  title: string;
  lockedLabel: string;
} {
  const upgradeTitle = UPGRADE_TITLES[station.id];
  if (upgradeTitle) {
    return { title: upgradeTitle, lockedLabel: 'Locked' };
  }
  if (station.kind === 'plot') {
    return {
      title: `Coop ${Number(station.id.replace('plot-', '')) + 1}`,
      lockedLabel: 'Locked',
    };
  }
  if (station.kind === 'coop-hen') {
    return { title: 'Hen', lockedLabel: 'Locked' };
  }
  if (station.kind === 'coop-quota') {
    return { title: 'Quota', lockedLabel: 'Locked' };
  }
  if (station.kind === 'coop-storage') {
    return { title: 'Storage', lockedLabel: 'Locked' };
  }
  if (station.kind === 'skyscraper') {
    return { title: 'Tower', lockedLabel: 'Locked' };
  }
  return {
    title:
      AUTOMATION_TITLES[station.id] ?? station.id.replace('automation-', ''),
    lockedLabel: 'Locked',
  };
}

function formatCost(cost: number): string {
  return `$${Math.ceil(cost).toLocaleString('en-US')}`;
}

function makeStationFormatter(
  resolveTitle?: StationTitleResolver,
): (station: PurchaseStation) => StationLabel {
  return (station) => {
    const remaining = Math.max(0, station.cost - station.bank);
    const resolved = resolveTitle
      ? resolveTitle(station)
      : defaultStationTitle(station);
    return {
      title: resolved.title,
      cost: formatCost(remaining),
      lockedLabel: resolved.lockedLabel,
    };
  };
}

export interface FarmSceneOptions {
  resolveStationTitle?: StationTitleResolver;
}

export function createFarmScene(
  canvas: HTMLCanvasElement,
  options: FarmSceneOptions = {},
): SceneHandle {
  const renderer = new Renderer({
    canvas,
    alpha: false,
    antialias: true,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
  });
  const gl = renderer.gl as OGLRenderingContext | undefined;
  if (!gl) {
    throw new Error('WebGL is unavailable');
  }

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.depthFunc(gl.LEQUAL);

  const world = createFarmWorld(gl);
  const initialLighting = getDayNightLighting(0);
  gl.clearColor(...initialLighting.sky);
  applyLighting(world.materials, initialLighting);
  const followCamera = createFollowCamera(gl);
  const { camera } = followCamera;

  const environment = createStaticEnvironment(world);
  const coops = FARM_LAYOUT.coops.map((coop, index) =>
    createCoop(world, { ...coop, index }),
  );
  const kitchen = createKitchen(world);
  const stand = createQueueStand(world);
  const trashBin = createTrashBin(world);
  const worker = createWorker(world);
  const customers = createCustomerPool(world);
  const employees = createEmployeeViews(world);
  const stations = createStationViews(world);
  const flights = createEggFlights(world);
  const salePopups = createSalePopups(world);
  const traffic = createTraffic(world);
  const weasels = createWeaselPool(world);
  const explosions = createExplosionPool(world);
  const skyscraper = createSkyscraper(world);
  const debugOverlay = createDebugOverlay(world);
  const runtime = createSceneRuntime();
  const marker = addMesh(gl, {
    parent: world.scene,
    geometry: world.geometries.cylinder,
    program: world.materials.water,
    position: [0, 0.03, 0],
    scale: [0.55, 0.05, 0.55],
  });
  const formatStation = makeStationFormatter(options.resolveStationTitle);
  const views = {
    coops,
    kitchen,
    stand,
    trashBin,
    worker,
    customers,
    employees,
    stations,
    flights,
    salePopups,
    marker,
    weasels,
    explosions,
    skyscraper,
    debugOverlay,
    materials: world.materials,
  };

  const raycast = new Raycast();
  let width = 1;
  let height = 1;
  let pickHandler: ((point: Vec2) => void) | null = null;

  followCamera.snapTo(FARM_LAYOUT.workerStart);

  function resize(nextWidth: number, nextHeight: number) {
    width = Math.max(1, Math.round(nextWidth));
    height = Math.max(1, Math.round(nextHeight));
    renderer.setSize(width, height);
    followCamera.resize(width, height);
  }

  function screenToGround(clientX: number, clientY: number): Vec2 | null {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    camera.updateMatrixWorld();
    raycast.castMouse(camera, [nx, ny]);
    const { origin, direction } = raycast;
    if (Math.abs(direction.y) < 1e-5) {
      return null;
    }
    const distance = -origin.y / direction.y;
    if (distance <= 0) {
      return null;
    }
    return {
      x: origin.x + direction.x * distance,
      z: origin.z + direction.z * distance,
    };
  }

  const handlePointerUp = (event: PointerEvent) => {
    if (event.button !== 0) {
      return;
    }
    const point = screenToGround(event.clientX, event.clientY);
    if (point) {
      pickHandler?.(point);
    }
  };
  canvas.addEventListener('pointerup', handlePointerUp);

  resize(1, 1);

  return {
    tick({ state, input, deltaSeconds, onPick }) {
      pickHandler = onPick;
      let next = state;
      let remaining = deltaSeconds;
      const events: SimulationEvent[] = [];
      while (remaining > 0) {
        const step = Math.min(remaining, MAX_STEP_SECONDS);
        remaining -= step;
        next = stepSimulation(next, input, step, events);
      }
      processEggTransfers(flights, events, next.elapsed);
      syncSceneViews(views, next, {
        formatStation,
        runtime,
        deltaSeconds,
      });
      spawnSalePopups(salePopups, events, next.elapsed, 0);
      updateSalePopups(salePopups, next.elapsed, 0);
      updateTraffic(world, traffic, deltaSeconds);
      updateStaticEnvironment(environment, next.elapsed);
      const lighting = getDayNightLighting(next.elapsed);
      gl.clearColor(...lighting.sky);
      applyLighting(world.materials, lighting);
      syncWeasels(weasels, next);
      syncExplosions(explosions, next);
      syncDebugOverlay(debugOverlay, next);
      followCamera.follow({ x: next.worker.x, z: next.worker.z }, deltaSeconds);
      renderer.render({ scene: world.scene, camera, update: true });
      return next;
    },
    resize,
    destroy() {
      canvas.removeEventListener('pointerup', handlePointerUp);
    },
  };
}
