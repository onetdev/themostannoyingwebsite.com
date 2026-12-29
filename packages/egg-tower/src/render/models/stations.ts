import * as THREE from 'three';
import { economyConfig } from '#/config';
import {
  type GameState,
  getPurchaseStations,
  PURCHASE_PAD_POSITIONS,
  type PurchaseStation,
  type PurchaseStationKind,
} from '#/game';
import {
  createLabelCanvas,
  createSpriteMesh,
  drawSquircleLabel,
} from '#/render/core/draw-sprite';
import { addMesh } from '#/render/core/mesh';
import { createProgressBar, updateProgressBar } from '#/render/core/progress';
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
  outline: THREE.Object3D[];
  labelMesh: THREE.Mesh;
  labelCanvas: ReturnType<typeof createLabelCanvas>;
  sprite: ReturnType<typeof createCanvasSprite>;
  progress: ReturnType<typeof createProgressBar>;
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

function createStationView(
  world: FarmWorld,
  id: string,
  position: { x: number; z: number },
): StationView {
  const { gl, scene, geometries, materials } = world;
  const group = new THREE.Group();
  group.position.set(position.x, 0, position.z);
  scene.add(group);

  // Four thin slabs form the ground outline used by plot stations; each is
  // resized to the station's tile footprint when synced.
  const outline: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    outline.push(
      addMesh(gl, {
        parent: group,
        geometry: geometries.box,
        program: materials.fenceDark,
        position: [0, 0.03, side * 0.5],
        scale: [1, 0.06, 0.1],
      }),
      addMesh(gl, {
        parent: group,
        geometry: geometries.box,
        program: materials.fenceDark,
        position: [side * 0.5, 0.03, 0],
        scale: [0.1, 0.06, 1],
      }),
    );
  }
  outline.forEach((mesh) => {
    mesh.visible = false;
  });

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
    fillProgram: materials.star,
  });
  // Lay the progress bar flat on the ground instead of tilting toward camera.
  progress.group.rotation.x = -Math.PI / 2;

  return {
    id,
    group,
    outline,
    labelMesh,
    labelCanvas,
    sprite,
    progress,
  };
}

export function createStationViews(world: FarmWorld): StationViews {
  const views: StationView[] = [];
  // Cover every authored pad position up front; any additional station returned
  // by getPurchaseStations (marketing, lamp, cow, ...) is created lazily by
  // ensureStationViews() so new station kinds need no renderer changes.
  // Plot footprints (barn, chicken area, silo, cattle area) outline their rect
  // until built; 1×1 pads share this same lazy path.
  for (const [id, position] of Object.entries(PURCHASE_PAD_POSITIONS)) {
    views.push(createStationView(world, id, position));
  }
  const upgradeProps = createUpgradeProps(world);
  return { views, world, upgradeProps };
}

const OUTLINE_KINDS: ReadonlySet<PurchaseStationKind> = new Set([
  'barn-plot',
  'chicken-area',
]);

function isOutlineKind(station: PurchaseStation, state: GameState): boolean {
  if (OUTLINE_KINDS.has(station.kind)) {
    if (station.kind === 'barn-plot') {
      return !state.buildings.barnBuilt;
    }
    if (station.kind === 'chicken-area') {
      return !state.buildings.chickenArea;
    }
    return true;
  }
  if (station.kind === 'silo') {
    return !state.buildings.silo.built;
  }
  if (station.kind === 'cattle-area') {
    return !state.buildings.dairy.built;
  }
  return false;
}

function syncPlotOutline(
  view: StationView,
  station: PurchaseStation,
  state: GameState,
): void {
  const outline = isOutlineKind(station, state);
  const width = station.width ?? 2;
  const depth = station.depth ?? 2;
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const [north, south, west, east] = view.outline;
  north?.position.set(0, 0.03, -halfDepth);
  north?.scale.set(width + 0.1, 0.06, 0.1);
  south?.position.set(0, 0.03, halfDepth);
  south?.scale.set(width + 0.1, 0.06, 0.1);
  west?.position.set(-halfWidth, 0.03, 0);
  west?.scale.set(0.1, 0.06, depth);
  east?.position.set(halfWidth, 0.03, 0);
  east?.scale.set(0.1, 0.06, depth);
  view.outline.forEach((mesh) => {
    mesh.visible = outline;
  });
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
  const isPlot = isOutlineKind(station, state);
  const hasFootprint =
    station.width !== undefined && station.depth !== undefined;
  const scale = hasFootprint ? 1 : Math.max(0.72, station.radius / 0.5);
  view.group.scale.set(scale, 1, scale);
  syncPlotOutline(view, station, state);

  const label = formatStation(station);
  const banking = station.bank > 0;
  const style = resolvePadStyle(station);
  const surface = resolvePadPalette(style.tone, {
    locked: station.locked,
    banking,
  });
  refreshCanvasSprite(
    view.sprite,
    () =>
      drawSquircleLabel(view.labelCanvas, {
        title: label.title,
        cost: label.cost,
        locked: station.locked,
        lockedLabel: label.lockedLabel,
        banking,
        outlineOnly: isPlot,
        icon: PAD_ICONS[style.icon],
        surface,
      }),
    `${label.title}|${label.cost}|${label.lockedLabel ?? ''}|${station.locked}|${banking}|${station.kind}|${style.tone}|${style.icon}`,
  );

  const ratio = Math.min(1, station.bank / Math.max(station.cost, 0.01));
  const isActive = !station.locked && isBankingActive(state, station);
  updateProgressBar(view.progress, ratio, {
    elapsed: state.elapsed,
    state: progressStateFor(station.locked, ratio, isActive),
  });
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
