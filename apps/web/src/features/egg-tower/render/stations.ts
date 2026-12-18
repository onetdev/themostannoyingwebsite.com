import { type Mesh, Transform } from 'ogl';
import type { GameState, PurchaseStation, PurchaseStationKind } from '../game';
import { getPurchaseStations, PURCHASE_PAD_POSITIONS } from '../game';
import {
  createLabelCanvas,
  createSpriteMesh,
  drawSquircleLabel,
} from './draw-sprite';
import { addMesh } from './mesh';
import { createProgressBar, updateProgressBar } from './progress';
import { createCanvasSprite, refreshCanvasSprite } from './textures';
import type { FarmWorld } from './world';

export interface StationLabel {
  title: string;
  cost: string;
}

export interface StationView {
  id: string;
  group: Transform;
  pad: Mesh;
  padOutline: Mesh;
  outline: Transform[];
  labelMesh: Mesh;
  labelCanvas: ReturnType<typeof createLabelCanvas>;
  sprite: ReturnType<typeof createCanvasSprite>;
  progress: ReturnType<typeof createProgressBar>;
  lastKind: PurchaseStationKind | null;
}

export interface StationViews {
  views: StationView[];
}

const LABEL_SIZE = 512;
const LABEL_SCALE = 0.0038;
const PAD_SIZE = 1.95;
const PAD_THICKNESS = 0.045;
const PAD_LABEL_Y = 0.06;

function createStationView(
  world: FarmWorld,
  id: string,
  position: { x: number; z: number },
): StationView {
  const { gl, scene, geometries, materials } = world;
  const group = new Transform();
  group.position.set(position.x, 0, position.z);
  group.setParent(scene);

  // Flat rounded ground base; the squircle lettering is painted over it.
  const padOutline = addMesh(gl, {
    parent: group,
    geometry: geometries.cylinder,
    program: materials.stationPadBorder,
    position: [0, PAD_THICKNESS * 0.4, 0],
    scale: [PAD_SIZE + 0.18, PAD_THICKNESS * 0.8, PAD_SIZE + 0.18],
    rotationY: 0,
  });

  const pad = addMesh(gl, {
    parent: group,
    geometry: geometries.cylinder,
    program: materials.stationPad,
    position: [0, PAD_THICKNESS * 0.9, 0],
    scale: [PAD_SIZE, PAD_THICKNESS * 0.8, PAD_SIZE],
    rotationY: 0,
  });

  // Four thin slabs form the ground outline used by coop plot stations.
  const outline: Transform[] = [];
  for (const side of [-1, 1]) {
    outline.push(
      addMesh(gl, {
        parent: group,
        geometry: geometries.box,
        program: materials.fenceDark,
        position: [0, 0.03, side * 1.02],
        scale: [2.28, 0.06, 0.1],
      }),
      addMesh(gl, {
        parent: group,
        geometry: geometries.box,
        program: materials.fenceDark,
        position: [side * 1.12, 0.03, 0],
        scale: [0.1, 0.06, 2.14],
      }),
    );
  }
  outline.forEach((mesh) => {
    mesh.visible = false;
  });

  const labelCanvas = createLabelCanvas(LABEL_SIZE, LABEL_SIZE);
  const sprite = createCanvasSprite(gl, labelCanvas.canvas);
  const labelMesh = createSpriteMesh(gl, sprite);
  labelMesh.setParent(group);
  // Lie the label flat on the ground and face it up (rotate -90° on X).
  labelMesh.position.set(0, PAD_LABEL_Y, 0);
  labelMesh.rotation.x = -Math.PI / 2;
  labelMesh.scale.set(LABEL_SIZE * LABEL_SCALE, LABEL_SIZE * LABEL_SCALE, 1);
  labelMesh.visible = true;

  const progress = createProgressBar(world, {
    parent: group,
    position: [0, PAD_LABEL_Y + 0.01, PAD_SIZE / 2 - 0.16],
    width: 1.35,
    fillProgram: materials.star,
  });
  // Lay the progress bar flat on the ground instead of tilting toward camera.
  progress.group.rotation.x = -Math.PI / 2;

  return {
    id,
    group,
    pad,
    padOutline,
    outline,
    labelMesh,
    labelCanvas,
    sprite,
    progress,
    lastKind: null,
  };
}

export function createStationViews(world: FarmWorld): StationViews {
  const views: StationView[] = [];
  for (const [id, position] of Object.entries(PURCHASE_PAD_POSITIONS)) {
    views.push(createStationView(world, id, position));
  }
  for (let index = 0; index < 5; index += 1) {
    const view = createStationView(world, `plot-${index}`, { x: 0, z: 0 });
    view.group.visible = false;
    views.push(view);
  }
  return { views };
}

function syncPlotOutline(view: StationView, station: PurchaseStation): void {
  const isPlot = station.kind === 'plot';
  view.pad.visible = !isPlot;
  view.padOutline.visible = !isPlot;
  view.outline.forEach((mesh) => {
    mesh.visible = isPlot;
  });
}

function isWorkerNear(state: GameState, station: PurchaseStation): boolean {
  if (station.kind === 'plot') {
    return (
      Math.abs(state.worker.x - station.x) <= (station.width ?? 2) / 2 &&
      Math.abs(state.worker.z - station.z) <= (station.depth ?? 2) / 2
    );
  }
  return (
    Math.hypot(state.worker.x - station.x, state.worker.z - station.z) <=
    station.radius
  );
}

export function syncStations(
  stations: StationViews,
  state: GameState,
  formatStation: (station: PurchaseStation) => StationLabel,
): void {
  const active = getPurchaseStations(state);
  const activeById = new Map(active.map((station) => [station.id, station]));

  for (const view of stations.views) {
    const station = activeById.get(view.id);
    if (!station) {
      view.group.visible = false;
      continue;
    }
    view.group.visible = true;
    view.group.position.set(station.x, 0, station.z);
    view.lastKind = station.kind;
    syncPlotOutline(view, station);

    const label = formatStation(station);
    const banking = station.bank > 0;
    refreshCanvasSprite(
      view.sprite,
      () =>
        drawSquircleLabel(view.labelCanvas, {
          title: label.title,
          cost: label.cost,
          locked: station.locked,
          banking,
          outlineOnly: station.kind === 'plot',
        }),
      `${label.title}|${label.cost}|${station.locked}|${banking}|${station.kind}`,
    );

    const ratio = Math.min(1, station.bank / Math.max(station.cost, 0.01));
    const isActive = !station.locked && isWorkerNear(state, station);
    updateProgressBar(view.progress, ratio, {
      elapsed: state.elapsed,
      state: station.locked
        ? 'idle'
        : ratio >= 1
          ? 'full'
          : ratio > 0 || isActive
            ? 'progress'
            : 'idle',
    });
  }
}
