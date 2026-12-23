import * as THREE from 'three';
import {
  FARM_BOUNDS,
  FARM_LAYOUT,
  type GameInput,
  type GameState,
  MAX_STEP_SECONDS,
  type SimulationEvent,
  stepSimulation,
  type Vec2,
} from '../game';
import { createCustomerPool } from './actors/customers';
import { createEggFlights, processEggTransfers } from './actors/egg-flights';
import { createEmployeeViews } from './actors/employees';
import {
  createSalePopups,
  spawnSalePopups,
  updateSalePopups,
} from './actors/floating-coins';
import { createFollowCamera } from './core/camera';
import { resolveCameraFocus, resolveViewBounds } from './core/camera-fit';
import { getDayNightLighting, getNightness } from './core/day-night';
import { applySceneLighting, type SharedLighting } from './core/materials';
import { addMesh, disposeObject, enableShadows } from './core/mesh';
import {
  applyShadowFit,
  fitShadowCamera,
  groundRectOfFit,
} from './core/shadow-camera';
import { WireframeToggler } from './core/wireframe';
import { createFarmWorld } from './core/world';
import {
  createDebugOverlay,
  syncDebugOverlay,
  syncShadowDebugFootprint,
} from './debug-overlay';
import { createRuntimeGlbBindings } from './glb/glb-bindings';
import {
  createCoop,
  createKitchen,
  createQueueStand,
  createTrashBin,
  createWorker,
} from './models/buildings';
import {
  createBakery,
  createDairy,
  createSilo,
  createWheatField,
} from './models/buildings-farm';
import { createDataCenter } from './models/datacenter';
import {
  createStaticEnvironment,
  updateStaticEnvironment,
} from './models/environment';
import { createExplosionPool } from './models/explosions';
import { createLamps } from './models/lamps';
import {
  createPondLife,
  type PondFeedLabel,
  syncPondLife,
} from './models/pond-life';
import {
  makeStationFormatter,
  type StationLabel,
  type StationTitleResolver,
} from './models/station-label';
import { createStationViews } from './models/stations';
import { createTraffic, updateTraffic } from './models/traffic';
import { createTruckView, getGateOpenAmount } from './models/truck';
import { createWeaselPool } from './models/weasels';
import { createSceneRuntime, syncSceneViews } from './sync';
import { createWorkerOutline } from './worker-outline';

export type { StationLabel, StationTitleResolver };

export interface SceneTick {
  state: GameState;
  input: GameInput;
  deltaSeconds: number;
  onPick: (point: Vec2) => void;
  /** Receives the simulation events and resulting state for this tick. */
  onSimulationEvents?: (
    events: readonly SimulationEvent[],
    next: GameState,
  ) => void;
}

export interface SceneHandle {
  tick(params: SceneTick): GameState;
  resize(width: number, height: number): void;
  destroy(): void;
}

function createLighting(scene: THREE.Scene): SharedLighting {
  const directional = new THREE.DirectionalLight(0xffffff, 1.4);
  directional.castShadow = true;
  directional.shadow.mapSize.set(2048, 2048);
  // The shadow frustum is fitted to the visible ground every frame by
  // `applyShadowFit`; only the bias values are static.
  directional.shadow.bias = -0.0008;
  directional.shadow.normalBias = 0.02;
  scene.add(directional);
  scene.add(directional.target);

  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x4a6b3d, 0.9);
  scene.add(hemisphere);

  const ambient = new THREE.AmbientLight(0xffffff, 0.35);
  scene.add(ambient);

  const fog = new THREE.Fog(0xbfd6e0, 26, 52);
  scene.fog = fog;

  return { directional, hemisphere, ambient, fog };
}

export interface FarmSceneOptions {
  resolveStationTitle?: StationTitleResolver;
  /** Localized label drawn on the pier-end feeding spot. */
  resolvePondFeedLabel?: () => PondFeedLabel;
}

export function createFarmScene(
  canvas: HTMLCanvasElement,
  options: FarmSceneOptions = {},
): SceneHandle {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    stencil: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const world = createFarmWorld(renderer);
  const lighting = createLighting(world.scene);
  const initialLighting = getDayNightLighting(0);
  applySceneLighting(world.scene, lighting, initialLighting);
  const followCamera = createFollowCamera();
  const { camera } = followCamera;
  world.scene.add(camera);

  // The farm is narrower than the viewport on landscape screens, so the camera
  // keeps the view inside the walkable area wherever the viewport leaves slack.
  // `resolveCameraFocus` falls back to following the worker on axes where the
  // view is too wide and blends back whenever the worker would leave the screen.
  let shadowLightDirection = new THREE.Vector3(
    ...initialLighting.lightDirection,
  );
  // Bounds derive from the farm fence so a resized farm carries the camera with
  // it. The clamp measures width at the bottom screen row and depth on the
  // centre column; see `core/camera-fit.ts`.
  const cameraBounds = resolveViewBounds(FARM_BOUNDS);
  followCamera.setFocusResolver((focus, worker) =>
    resolveCameraFocus({
      worker,
      focus,
      bounds: cameraBounds,
      view: followCamera.viewMetrics(),
    }),
  );

  const environment = createStaticEnvironment(world);
  const pondLife = createPondLife(world);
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
  const dataCenter = createDataCenter(world);
  const silo = createSilo(world);
  const dairy = createDairy(world);
  const bakery = createBakery(world);
  const wheatField = createWheatField(world);
  const truck = createTruckView(world);
  const lamps = createLamps(world);
  const debugOverlay = createDebugOverlay(world);
  const workerOutline = createWorkerOutline(worker.group);
  const wireframe = new WireframeToggler(world.scene);
  const runtime = createSceneRuntime();
  const marker = addMesh(renderer, {
    parent: world.scene,
    geometry: world.geometries.cylinder,
    program: world.materials.water,
    position: [0, 0.03, 0],
    scale: [0.55, 0.05, 0.55],
  });
  enableShadows(world.scene);
  for (const mesh of flights.flights.map((flight) => flight.mesh)) {
    mesh.castShadow = true;
  }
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
    dataCenter,
    silo,
    dairy,
    bakery,
    wheatField,
    truck,
    lamps,
    debugOverlay,
  };
  const glbBindings = createRuntimeGlbBindings({
    coops,
    kitchen,
    stand,
    trashBin,
    worker,
    customers,
    employees,
    weasels,
    silo,
    dairy,
    bakery,
    dataCenter,
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let width = 1;
  let height = 1;
  let pickHandler: ((point: Vec2) => void) | null = null;

  followCamera.snapTo(FARM_LAYOUT.workerStart);

  // Runtime GLB models are requested during the first sync. Every family
  // appears once its model loads; runtime scaffolding stays live regardless.

  function resize(nextWidth: number, nextHeight: number) {
    width = Math.max(1, Math.round(nextWidth));
    height = Math.max(1, Math.round(nextHeight));
    renderer.setSize(width, height, false);
    followCamera.resize(width, height);
  }

  function screenToGround(clientX: number, clientY: number): Vec2 | null {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    camera.updateMatrixWorld();
    raycaster.setFromCamera(pointer, camera);
    const { origin, direction } = raycaster.ray;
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
    tick({ state, input, deltaSeconds, onPick, onSimulationEvents }) {
      pickHandler = onPick;
      let next = state;
      let remaining = deltaSeconds;
      const events: SimulationEvent[] = [];
      while (remaining > 0) {
        const step = Math.min(remaining, MAX_STEP_SECONDS);
        remaining -= step;
        next = stepSimulation(next, input, step, events);
      }
      onSimulationEvents?.(events, next);
      processEggTransfers(flights, events, next.elapsed);
      const currentLighting = getDayNightLighting(
        next.elapsed,
        next.cheats.timeOverride,
      );
      syncSceneViews(views, next, {
        formatStation,
        runtime,
        deltaSeconds,
        nightness: getNightness(currentLighting),
      });
      glbBindings.sync(next);
      spawnSalePopups(salePopups, events, next.elapsed, 0);
      updateSalePopups(salePopups, next.elapsed, 0);
      updateTraffic(world, traffic, deltaSeconds);
      updateStaticEnvironment(environment, {
        gateOpen: getGateOpenAmount(next),
      });
      syncPondLife(pondLife, {
        state: next,
        events,
        elapsed: next.elapsed,
        deltaSeconds,
        feedLabel: options.resolvePondFeedLabel?.(),
      });
      applySceneLighting(world.scene, lighting, currentLighting);
      syncDebugOverlay(debugOverlay, next);
      wireframe.sync(next.cheats.wireframe);
      followCamera.follow({ x: next.worker.x, z: next.worker.z }, deltaSeconds);
      // Refit the sun to what is on screen *after* the camera moved, so the
      // shadow frustum covers exactly the visible ground plus caster height.
      shadowLightDirection = shadowLightDirection.set(
        ...currentLighting.lightDirection,
      );
      const shadowFit = fitShadowCamera({
        view: followCamera.groundRect(),
        lightDirection: shadowLightDirection,
        mapSize: lighting.directional.shadow.mapSize.x,
      });
      applyShadowFit(lighting.directional, shadowFit, shadowLightDirection);
      syncShadowDebugFootprint(
        debugOverlay,
        next.cheats.debugPaths ? groundRectOfFit(shadowFit) : null,
      );
      renderer.render(world.scene, camera);
      workerOutline.render(renderer, world.scene, camera);
      return next;
    },
    resize,
    destroy() {
      canvas.removeEventListener('pointerup', handlePointerUp);
      glbBindings.dispose();
      workerOutline.dispose();
      disposeObject(world.scene);
      world.dispose();
      renderer.dispose();
    },
  };
}
