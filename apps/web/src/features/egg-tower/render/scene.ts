import * as THREE from 'three';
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
import {
  createBakery,
  createCornfield,
  createDairy,
  createSilo,
} from './buildings-farm';
import { createFollowCamera } from './camera';
import { createCustomerPool, type OrderProductLabel } from './customers';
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
import { loadGltfModel } from './gltf';
import { applySceneLighting, type SharedLighting } from './materials';
import { addMesh, disposeObject, enableShadows } from './mesh';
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
  'automation-farmhand': 'Farmhand',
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
  if (station.kind === 'barn-plot') {
    return { title: 'Barn', lockedLabel: 'Locked' };
  }
  if (station.kind === 'silo') {
    return { title: 'Silo', lockedLabel: 'Locked' };
  }
  if (station.kind === 'scythe') {
    return { title: 'Scythe', lockedLabel: 'Locked' };
  }
  if (station.kind === 'bakery') {
    return { title: 'Bakery', lockedLabel: 'Locked' };
  }
  if (station.kind === 'dairy') {
    return { title: 'Dairy', lockedLabel: 'Locked' };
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
      lockedCost: resolved.lockedLabel,
    } as StationLabel & { lockedCost?: string };
  };
}

function createLighting(scene: THREE.Scene): SharedLighting {
  const directional = new THREE.DirectionalLight(0xffffff, 1.4);
  directional.castShadow = true;
  directional.shadow.mapSize.set(2048, 2048);
  directional.shadow.camera.near = 1;
  directional.shadow.camera.far = 70;
  directional.shadow.camera.left = -18;
  directional.shadow.camera.right = 18;
  directional.shadow.camera.top = 18;
  directional.shadow.camera.bottom = -18;
  directional.shadow.bias = -0.0008;
  directional.shadow.normalBias = 0.02;
  directional.target.position.set(0, 0, -2);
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
  resolveProductLabel?: OrderProductLabel;
}

export function createFarmScene(
  canvas: HTMLCanvasElement,
  options: FarmSceneOptions = {},
): SceneHandle {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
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
  const silo = createSilo(world);
  const dairy = createDairy(world);
  const bakery = createBakery(world);
  const cornfield = createCornfield(world);
  const debugOverlay = createDebugOverlay(world);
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
  const resolveProductLabel = options.resolveProductLabel;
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
    silo,
    dairy,
    bakery,
    cornfield,
    debugOverlay,
    materials: world.materials,
  };

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let width = 1;
  let height = 1;
  let pickHandler: ((point: Vec2) => void) | null = null;

  followCamera.snapTo(FARM_LAYOUT.workerStart);

  // Swap the procedural worker for the authored GLB once it loads. The farm
  // stays fully usable immediately; a failed load keeps the procedural rig.
  let workerModel: THREE.Group | null = null;
  let mixer: THREE.AnimationMixer | null = null;
  let disposed = false;
  void loadGltfModel('worker.glb')
    .then((model) => {
      if (disposed) {
        model.dispose();
        return;
      }
      const rigGroup = worker.group;
      const carriedGroup = worker.carried.parent;
      model.scene.name = 'worker-glb';
      model.scene.position.set(0, 0, 0);
      rigGroup.add(model.scene);
      workerModel = model.scene;
      if (model.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model.scene);
        for (const clip of model.animations) {
          mixer.clipAction(clip).play();
        }
      }
      // Hide the procedural figure's visible meshes but keep its rig groups
      // (the carried-egg stack lives under one) and the GLB visible.
      rigGroup.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.visible = false;
        }
      });
      model.scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.visible = true;
        }
      });
      carriedGroup?.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.visible = true;
        }
      });
    })
    .catch(() => {
      // Keep the procedural worker; the GLB is an optional visual upgrade.
    });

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
      syncSceneViews(views, next, {
        formatStation,
        productLabel: resolveProductLabel,
        runtime,
        deltaSeconds,
      });
      spawnSalePopups(salePopups, events, next.elapsed, 0);
      updateSalePopups(salePopups, next.elapsed, 0);
      updateTraffic(world, traffic, deltaSeconds);
      if (mixer) {
        mixer.update(deltaSeconds);
      }
      void workerModel;
      updateStaticEnvironment(environment, next.elapsed);
      const currentLighting = getDayNightLighting(next.elapsed);
      applySceneLighting(world.scene, lighting, currentLighting);
      syncWeasels(weasels, next);
      syncExplosions(explosions, next);
      syncDebugOverlay(debugOverlay, next);
      followCamera.follow({ x: next.worker.x, z: next.worker.z }, deltaSeconds);
      renderer.render(world.scene, camera);
      return next;
    },
    resize,
    destroy() {
      disposed = true;
      canvas.removeEventListener('pointerup', handlePointerUp);
      mixer?.stopAllAction();
      disposeObject(world.scene);
      renderer.dispose();
    },
  };
}
