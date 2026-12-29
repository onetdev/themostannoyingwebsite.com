import * as THREE from 'three';
import { economyConfig, renderConfig } from '#/config';
import {
  type GameState,
  getPurchaseStations,
  PURCHASE_PAD_POSITIONS,
  type PurchaseStation,
} from '#/game';
import {
  registerBillboard,
  unregisterBillboard,
} from '#/render/camera/camera-state';
import {
  createLabelCanvas,
  createSpriteMesh,
  drawFootprintLayer,
  drawPlotBillboardLabel,
  drawSquircleLabel,
  FOOTPRINT_PIXELS_PER_TILE,
  type PlotProgressState,
} from '#/render/core/draw-sprite';
import {
  createProgressBar,
  FULL_FLASH_SPEED,
  setProgressBarWidth,
  updateProgressBar,
} from '#/render/core/progress';
import {
  createCanvasSprite,
  refreshCanvasSprite,
} from '#/render/core/textures';
import type { FarmWorld } from '#/render/core/world';
import { PAD_ICONS, resolvePadPalette, resolvePadStyle } from './pad-style';
import type { StationLabel } from './station-label';
import {
  createUpgradeProps,
  syncUpgradeProps,
  type UpgradePropsView,
} from './upgrade-props';

export type { StationLabel };

export interface StationView {
  id: string;
  group: THREE.Group;
  /** Flat semi-opaque / dashed layer for building-plot stations. */
  footprintMesh: THREE.Mesh;
  footprintCanvas: ReturnType<typeof createLabelCanvas>;
  footprintSprite: ReturnType<typeof createCanvasSprite>;
  labelMesh: THREE.Mesh;
  labelCanvas: ReturnType<typeof createLabelCanvas>;
  sprite: ReturnType<typeof createCanvasSprite>;
  progress: ReturnType<typeof createProgressBar>;
  /** Whether this view currently renders as a building plot. */
  isFootprint: boolean;
  /** Whether the label sprite is registered in the billboard registry. */
  isBillboard: boolean;
}

export interface StationViews {
  views: StationView[];
  world: FarmWorld;
  upgradeProps: UpgradePropsView;
}

const LABEL_SIZE = 512;
const LABEL_SCALE = 0.00195;
const PAD_SIZE = 1;
const PAD_LABEL_Y = 0.06;
const PLOT_FOOTPRINT_Y = 0.035;
const PLOT_LABEL_Y = 0.5;
const PROGRESS_KEY_BUCKETS = 200;

/**
 * The progress strip is quantized into 200 buckets, and the full-state flash
 * toggles ~every 0.45 s, so the plot billboard only redraws when the visible
 * strip actually changes.
 */

function createStationView(
  world: FarmWorld,
  id: string,
  position: { x: number; z: number },
): StationView {
  const { gl, scene, geometries } = world;
  const group = new THREE.Group();
  group.position.set(position.x, 0, position.z);
  scene.add(group);

  // Footprint layer for building plots. The canvas resizes to the plot's tile
  // footprint on sync, so initially it is a 1×1 tile.
  const footprintCanvas = createLabelCanvas(
    FOOTPRINT_PIXELS_PER_TILE,
    FOOTPRINT_PIXELS_PER_TILE,
  );
  const footprintSprite = createCanvasSprite(gl, footprintCanvas.canvas);
  const footprintMesh = new THREE.Mesh(
    geometries.ground,
    footprintSprite.material,
  );
  footprintMesh.rotation.x = -Math.PI / 2;
  footprintMesh.position.set(0, PLOT_FOOTPRINT_Y, 0);
  footprintMesh.castShadow = false;
  footprintMesh.receiveShadow = false;
  footprintMesh.visible = false;
  group.add(footprintMesh);

  const labelCanvas = createLabelCanvas(LABEL_SIZE, LABEL_SIZE);
  const sprite = createCanvasSprite(gl, labelCanvas.canvas);
  const labelMesh = createSpriteMesh(gl, sprite);
  group.add(labelMesh);
  // Lie the label flat on the ground and face it up (rotate -90° on X).
  labelMesh.position.set(0, PAD_LABEL_Y, 0);
  labelMesh.rotation.x = -Math.PI / 2;
  labelMesh.scale.set(LABEL_SIZE * LABEL_SCALE, LABEL_SIZE * LABEL_SCALE, 1);
  labelMesh.visible = true;

  const progress = createProgressBar(world, {
    parent: group,
    position: [0, PAD_LABEL_Y + 0.01, PAD_SIZE / 2 - 0.088],
    width: 0.7425,
    fillProgram: world.materials.star,
  });
  // Lay the progress bar flat on the ground instead of tilting toward camera.
  progress.group.rotation.x = -Math.PI / 2;

  return {
    id,
    group,
    footprintMesh,
    footprintCanvas,
    footprintSprite,
    labelMesh,
    labelCanvas,
    sprite,
    progress,
    isFootprint: false,
    isBillboard: false,
  };
}

export function createStationViews(world: FarmWorld): StationViews {
  const views: StationView[] = [];
  // Cover every authored pad position up front; any additional station returned
  // by getPurchaseStations (marketing, lamp, cow, ...) is created lazily by
  // ensureStationViews() so new station kinds need no renderer changes.
  for (const [id, position] of Object.entries(PURCHASE_PAD_POSITIONS)) {
    views.push(createStationView(world, id, position));
  }
  const upgradeProps = createUpgradeProps(world);
  return { views, world, upgradeProps };
}

function isBankingActive(state: GameState, station: PurchaseStation): boolean {
  const dwell = state.purchaseDwell;
  return (
    dwell !== null &&
    dwell.stationId === station.id &&
    dwell.elapsed >= economyConfig.purchaseBank.dwellSeconds
  );
}

function ensureStationViews(
  stations: StationViews,
  active: PurchaseStation[],
): void {
  const existingIds = new Set(stations.views.map((view) => view.id));
  for (const station of active) {
    if (existingIds.has(station.id)) {
      continue;
    }
    const view = createStationView(stations.world, station.id, {
      x: station.x,
      z: station.z,
    });
    stations.views.push(view);
    existingIds.add(station.id);
  }
}

function progressStateFor(
  locked: boolean,
  ratio: number,
  active: boolean,
): 'idle' | 'progress' | 'full' {
  if (locked) {
    return 'idle';
  }
  if (ratio >= 1) {
    return 'full';
  }
  return ratio > 0 || active ? 'progress' : 'idle';
}

function hasFootprint(station: PurchaseStation): boolean {
  return station.width !== undefined && station.depth !== undefined;
}

function syncFootprintLayer(
  view: StationView,
  station: PurchaseStation,
  surface: { border: string; fill: string },
  engaged: boolean,
): void {
  const width = station.width ?? 1;
  const depth = station.depth ?? 1;
  const canvasWidth = Math.max(
    1,
    Math.round(width * FOOTPRINT_PIXELS_PER_TILE),
  );
  const canvasHeight = Math.max(
    1,
    Math.round(depth * FOOTPRINT_PIXELS_PER_TILE),
  );
  const canvas = view.footprintCanvas.canvas;
  if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    view.footprintSprite.lastDrawKey = null;
  }
  const key = `${width}x${depth}|${surface.fill}|${surface.border}|${engaged}`;
  refreshCanvasSprite(
    view.footprintSprite,
    () => drawFootprintLayer(view.footprintCanvas, { surface, engaged }),
    key,
  );
  // The shared ground plane is the full island size; scale it to the plot.
  view.footprintMesh.scale.set(
    width / renderConfig.world.groundWidth,
    depth / renderConfig.world.groundDepth,
    1,
  );
}

interface StationViewSync {
  view: StationView;
  station: PurchaseStation;
  state: GameState;
  formatStation: (station: PurchaseStation) => StationLabel;
}

function syncStationView({
  view,
  station,
  state,
  formatStation,
}: StationViewSync): void {
  view.group.visible = true;
  view.group.position.set(station.x, 0, station.z);
  const isPlot = hasFootprint(station);
  view.isFootprint = isPlot;
  const scale = isPlot ? 1 : Math.max(0.72, station.radius / 0.5);
  view.group.scale.set(scale, 1, scale);

  const label = formatStation(station);
  const banking = station.bank > 0;
  const style = resolvePadStyle(station);
  const surface = resolvePadPalette(style.tone, {
    locked: station.locked,
    banking,
  });

  const ratio = Math.min(1, station.bank / Math.max(station.cost, 0.01));
  const isActive = !station.locked && isBankingActive(state, station);
  // Only an unlocked, dwelled plot gets the stronger footprint opacity.
  const engaged = !station.locked && isActive;

  if (isPlot) {
    syncFootprintLayer(view, station, surface, engaged);
  }
  view.footprintMesh.visible = isPlot;

  // Plot labels are billboards so the text stays readable from any camera
  // yaw; pad labels stay flat on the ground like the squircle they sit on.
  if (isPlot && !view.isBillboard) {
    registerBillboard(view.labelMesh);
    view.isBillboard = true;
  } else if (!isPlot && view.isBillboard) {
    unregisterBillboard(view.labelMesh);
    view.isBillboard = false;
  }
  if (isPlot) {
    view.labelMesh.position.set(0, PLOT_LABEL_Y, 0);
  } else {
    view.labelMesh.position.set(0, PAD_LABEL_Y, 0);
    view.labelMesh.rotation.set(-Math.PI / 2, 0, 0);
  }

  const progressState: PlotProgressState = progressStateFor(
    station.locked,
    ratio,
    isActive,
  );
  if (isPlot) {
    syncPlotBillboard({
      view,
      station,
      state,
      label,
      banking,
      style,
      surface,
      ratio,
      progressState,
    });
    return;
  }

  refreshCanvasSprite(
    view.sprite,
    () =>
      drawSquircleLabel(view.labelCanvas, {
        title: label.title,
        cost: label.cost,
        locked: station.locked,
        lockedLabel: label.lockedLabel,
        banking,
        outlineOnly: false,
        icon: PAD_ICONS[style.icon],
        surface,
      }),
    `${label.title}|${label.cost}|${label.lockedLabel ?? ''}|${station.locked}|${banking}|${station.kind}|${style.tone}|${style.icon}`,
  );

  const depth = station.depth ?? 1;
  setProgressBarWidth(view.progress, 0.7425);
  view.progress.group.position.set(0, PAD_LABEL_Y + 0.01, depth / 2 - 0.088);
  updateProgressBar(view.progress, ratio, {
    elapsed: state.elapsed,
    state: progressState,
  });
}

interface PlotBillboardSync {
  view: StationView;
  station: PurchaseStation;
  state: GameState;
  label: StationLabel;
  banking: boolean;
  style: ReturnType<typeof resolvePadStyle>;
  surface: { border: string; fill: string };
  ratio: number;
  progressState: PlotProgressState;
}

/** Plot billboards carry the progress strip inside the same canvas. */
function syncPlotBillboard({
  view,
  station,
  state,
  label,
  banking,
  style,
  surface,
  ratio,
  progressState,
}: PlotBillboardSync): void {
  view.progress.group.visible = false;
  const bucket = Math.round(ratio * PROGRESS_KEY_BUCKETS);
  const flash =
    progressState === 'full'
      ? Math.sin(state.elapsed * FULL_FLASH_SPEED) > 0
      : false;
  refreshCanvasSprite(
    view.sprite,
    () =>
      drawPlotBillboardLabel(view.labelCanvas, {
        title: label.title,
        cost: label.cost,
        locked: station.locked,
        lockedLabel: label.lockedLabel,
        icon: PAD_ICONS[style.icon],
        surface,
        progress: ratio,
        progressState,
        flash,
      }),
    `${label.title}|${label.cost}|${label.lockedLabel ?? ''}|${station.locked}|${banking}|${station.kind}|${style.tone}|${style.icon}|${bucket}|${progressState}|${flash}`,
  );
}

export function syncStations(
  stations: StationViews,
  state: GameState,
  formatStation: (station: PurchaseStation) => StationLabel,
): void {
  const active = getPurchaseStations(state);
  const activeById = new Map(active.map((station) => [station.id, station]));
  ensureStationViews(stations, active);

  for (const view of stations.views) {
    const station = activeById.get(view.id);
    if (!station) {
      view.group.visible = false;
      continue;
    }
    syncStationView({ view, station, state, formatStation });
  }
  // Building/decor props live with the station views so they are synced from
  // the full state every frame and share one prop set with `scene.ts`.
  syncUpgradeProps(stations.upgradeProps, state);
}
