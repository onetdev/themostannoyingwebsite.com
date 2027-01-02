import * as THREE from 'three';
import { clockConfig, worldConfig } from '#/config';
import {
  buildSurfaceMap,
  type GameInput,
  type GameState,
  type SimulationEvent,
  type SurfaceMap,
  stepSimulation,
  type Vec2,
} from '#/game';
import { FARM_LAYOUT } from '#/game/layout/positions';
import { clearTruckManeuverRouteCache } from '#/game/layout/truck-maneuver';
import { createCustomerPool } from './actors/customers';
import { createEggFlights, processEggTransfers } from './actors/egg-flights';
import { createEmployeeViews } from './actors/employees';
import {
  createSalePopups,
  spawnSalePopups,
  updateSalePopups,
} from './actors/floating-coins';
import { getCameraYaw, unregisterBillboardTree } from './camera/camera-state';
import { createFollowCamera } from './camera/follow-camera';
import {
  applyShadowLight,
  computeShadowFrustum,
  shadowFrustumFootprint,
} from './camera/shadow-frustum';
import {
  getDayNightLighting,
  getNightness,
  getVehicleLightness,
} from './core/day-night';
import { applySceneLighting, type SharedLighting } from './core/materials';
import { addMesh, disposeObject } from './core/mesh';
import { WireframeToggler } from './core/wireframe';
import { createFarmWorld } from './core/world';
import {
  createDebugOverlay,
  syncDebugOverlay,
  syncShadowDebugFootprint,
} from './debug-overlay';
import { createRuntimeGlbBindings } from './glb/glb-bindings';
import { bindCameraControls } from './input/controls';
import { resolvePick } from './input/picker';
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
  syncTerrainAO,
  updateEnvironmentBackdrop,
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
import { createTraffic, syncTraffic } from './models/traffic';
import { createTruckView, getGateOpenAmount } from './models/truck';
import { createUfoView } from './models/ufo';
import { createWeaselPool } from './models/weasels';
import {
  createSkyDome,
  disposeSkyDome,
  followSkyDome,
  updateSkyDome,
} from './sky/sky-dome';
import { createSceneRuntime, syncSceneViews } from './sync';
import { createWorkerOutline } from './worker-outline';
import { updateWindUniforms } from './world/wind';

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
  /** Re-renders the current scene graph without advancing the simulation. */
  renderFrame(): void;
  resize(width: number, height: number): void;
  /** True once the WebGL context has been lost (rendering silently stalls). */
  isContextLost(): boolean;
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

  // Ortho keeps every visible object at a similar camera-plane depth, so fog is
  // only a subtle distance cue rather than a depth gradient. Under the 45° yaw at
  // VIEW_SIZE = 14 the visible ground spans camera-plane depth 31.6..49.4. That
  // range is aspect-independent: with the camera yawed 45°, horizontal screen
  // movement runs perpendicular to the view direction, so only the vertical NDC
  // changes depth. It does move with `responsiveScale()`, but that stays pinned
  // at its 0.9 floor for any viewport whose longer side is >= 689px, which
  // covers every real device.
  //
  // The band therefore starts just past the play area (49.4) so the farm stays
  // crisp and only the outlying forest picks up tint.
  //
  // Eyeball starting point: not verified in a browser.
  const fog = new THREE.Fog(0xbfd6e0, 52, 100);
  scene.fog = fog;

  return { directional, hemisphere, ambient, fog };
}

export interface FarmSceneOptions {
  resolveStationTitle?: StationTitleResolver;
  /** Localized label drawn on the pier-end feeding spot. */
  resolvePondFeedLabel?: () => PondFeedLabel;
  /** True while an HTML overlay/modal is open: blocks canvas input. */
  isInputBlocked?: () => boolean;
  /** Element that owns gameplay keys; defaults to the canvas itself. */
  keyboardTarget?: HTMLElement;
  /** Seed the island apron/vegetation layout is generated from. */
  islandSeed?: number;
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

  const islandSeed = options.islandSeed ?? worldConfig.defaultIslandSeed;
  const world = createFarmWorld(renderer, islandSeed);
  const lighting = createLighting(world.scene);
  const initialLighting = getDayNightLighting(0.25);
  applySceneLighting(world.scene, lighting, initialLighting);
  const skyDome = createSkyDome();
  updateSkyDome(skyDome, initialLighting, 0);
  world.scene.add(skyDome.mesh);
  // The backdrop plane is created by the environment; initialise it with the
  // starting palette as soon as it exists.
  const environment = createStaticEnvironment(world);
  updateEnvironmentBackdrop(world, initialLighting, 0);
  const surfaceMap: SurfaceMap = buildSurfaceMap(islandSeed);
  const followCamera = createFollowCamera(surfaceMap, 16 / 9);
  const { camera } = followCamera;
  world.scene.add(camera);
  const shadowFrustum = computeShadowFrustum(surfaceMap);
  applyShadowLight(
    lighting.directional,
    shadowFrustum,
    initialLighting.lightDirection,
  );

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
  const ufo = createUfoView(world);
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
    ufo,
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

  let width = 1;
  let height = 1;
  let pickHandler: ((point: Vec2) => void) | null = null;
  const isInputBlocked = () =>
    options.isInputBlocked?.() === true || pickHandler === null;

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
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    camera.updateMatrixWorld();
    return followCamera.groundPoint(ndcX, ndcY);
  }

  let latestState: GameState | null = null;
  const handlePointerUp = (event: PointerEvent) => {
    if (event.button !== 0 || isInputBlocked()) {
      return;
    }
    const point = screenToGround(event.clientX, event.clientY);
    if (!point) {
      return;
    }
    if (latestState) {
      // Grid pick resolves pad/entity/ground priority and snaps blocked cells
      // to the nearest walkable target before walking the worker there.
      const pick = resolvePick(surfaceMap, latestState, point);
      if (pick.priority === 'blocked' && pick.point === point) {
        pickHandler?.(pick.point);
        return;
      }
      pickHandler?.(pick.point);
      return;
    }
    pickHandler?.(point);
  };
  canvas.addEventListener('pointerup', handlePointerUp);
  const cameraControls = bindCameraControls({
    canvas,
    keyboardTarget: options.keyboardTarget ?? canvas,
    camera: followCamera,
    isEnabled: () => !isInputBlocked(),
  });

  resize(1, 1);

  function renderFrame(): void {
    renderer.render(world.scene, camera);
    workerOutline.render(renderer, world.scene, camera);
  }

  return {
    tick({ state, input, deltaSeconds, onPick, onSimulationEvents }) {
      pickHandler = onPick;
      latestState = state;
      let next = state;
      let remaining = deltaSeconds;
      const events: SimulationEvent[] = [];
      while (remaining > 0) {
        const step = Math.min(remaining, clockConfig.maxStepSeconds);
        remaining -= step;
        next = stepSimulation(next, input, step, events);
      }
      onSimulationEvents?.(events, next);
      processEggTransfers(flights, events, next.elapsed);
      const currentLighting = getDayNightLighting(
        next.timeOfDay,
        next.cheats.timeOverride,
      );
      const vehicleLightness = getVehicleLightness(
        next.timeOfDay,
        next.cheats.timeOverride,
      );
      syncSceneViews(views, next, {
        formatStation,
        runtime,
        deltaSeconds,
        nightness: getNightness(currentLighting),
        vehicleLightness,
      });
      glbBindings.sync(next);
      const cameraYaw = getCameraYaw();
      spawnSalePopups(salePopups, events, next.elapsed, cameraYaw);
      updateSalePopups(salePopups, next.elapsed, cameraYaw);
      syncTraffic(world, traffic, next, vehicleLightness);
      updateStaticEnvironment(environment, {
        gateOpen: getGateOpenAmount(next),
      });
      syncTerrainAO(world, environment, next.purchases);
      syncPondLife(pondLife, {
        state: next,
        events,
        elapsed: next.elapsed,
        deltaSeconds,
        feedLabel: options.resolvePondFeedLabel?.(),
      });
      applySceneLighting(world.scene, lighting, currentLighting);
      updateEnvironmentBackdrop(world, currentLighting, next.elapsed);
      if (world.wind) {
        updateWindUniforms(world.wind, next.elapsed);
      }
      updateSkyDome(skyDome, currentLighting, next.elapsed);
      followSkyDome(skyDome, camera);
      syncDebugOverlay(debugOverlay, next);
      wireframe.sync(next.cheats.wireframe);
      followCamera.update(deltaSeconds);
      followCamera.follow({ x: next.worker.x, z: next.worker.z }, deltaSeconds);
      applyShadowLight(
        lighting.directional,
        shadowFrustum,
        currentLighting.lightDirection,
      );
      syncShadowDebugFootprint(
        debugOverlay,
        next.cheats.debugPaths ? shadowFrustumFootprint(shadowFrustum) : null,
      );
      renderFrame();
      return next;
    },
    renderFrame,
    resize,
    isContextLost() {
      return renderer.getContext().isContextLost();
    },
    destroy() {
      canvas.removeEventListener('pointerup', handlePointerUp);
      cameraControls.dispose();
      disposeSkyDome(skyDome);
      glbBindings.dispose();
      workerOutline.dispose();
      // The yaw/billboard registries hold Object3D references from this scene;
      // drop them before the scene graph is cleared.
      unregisterBillboardTree(world.scene);
      disposeObject(world.scene);
      clearTruckManeuverRouteCache();
      world.dispose();
      // Release the GPU context right away: in dev, remounts (Fast Refresh /
      // HMR) otherwise leave the old context alive until the browser evicts it
      // and the live canvas goes black. Safe when the context was already lost
      // (the scene component's recovery path).
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
