import type * as THREE from 'three';
import {
  type BuildingsState,
  type GameState,
  TILE_PLACEMENTS,
  tileCenter,
  tileRectCenter,
  type UpgradeLevels,
  type Vec2,
} from '#/game';
import { FARM_LAYOUT, getPadTile, pointAtTile } from '#/game/layout/positions';
import {
  createProgressBar,
  type ProgressBar,
  type ProgressBarState,
  updateWorldBar,
} from '#/render/core/progress';
import type { FarmWorld } from '#/render/core/world';
import {
  buildBushes,
  buildColdCellar,
  buildDogHouse,
  buildMilkStorage,
  buildPier,
  buildStorageCrate,
  buildWell,
} from './props/builders';

/**
 * Small procedural props for buildings, pads and decor that are not authored
 * as GLBs: cold cellar hatch, well, dog house, pier deck, bushes and the
 * one-time storage crates. They are render-only: collision, pathfinding and
 * purchases stay driven by the tile map and state.
 */
export type FarmPropId =
  | 'coldCellar'
  | 'well'
  | 'dogHouse'
  | 'pier'
  | 'bushes'
  | 'eggStorage1'
  | 'eggStorage2'
  | 'breadStorage1'
  | 'breadStorage2'
  | 'milkStorage1'
  | 'milkStorage2';

export interface UpgradePropsView {
  props: Record<FarmPropId, THREE.Group>;
  /** Churn progress bar hovering above the cold cellar hatch. */
  churnProgress: ProgressBar;
  world: FarmWorld;
}

interface PropSpec {
  position: Vec2;
  build: (world: FarmWorld) => THREE.Group;
  isVisible: (buildings: BuildingsState | null) => boolean;
}

/** Center of an authored purchase pad from `PAD_TILES`, falling back to a tile. */
function padCenter(stationId: string, fallback: Vec2): Vec2 {
  const tile = getPadTile(stationId);
  return tile ? pointAtTile(tile) : fallback;
}

const PROP_SPECS: Record<FarmPropId, PropSpec> = {
  coldCellar: {
    position: tileRectCenter(TILE_PLACEMENTS.coldCellar),
    build: buildColdCellar,
    isVisible: (buildings) => buildings?.coldCellar === true,
  },
  well: {
    position: padCenter('well-irrigation', FARM_LAYOUT.well),
    build: buildWell,
    isVisible: (buildings) => buildings?.wellBuilt === true,
  },
  dogHouse: {
    position: padCenter('dog-house', tileCenter(-3, 3)),
    build: buildDogHouse,
    isVisible: (buildings) => buildings?.dogHouseBuilt === true,
  },
  pier: {
    position: tileRectCenter(TILE_PLACEMENTS.pier),
    build: buildPier,
    isVisible: (buildings) => buildings?.pierBuilt === true,
  },
  bushes: {
    position: tileRectCenter(TILE_PLACEMENTS.bushes),
    build: buildBushes,
    isVisible: () => true,
  },
  eggStorage1: {
    position: padCenter('egg-storage-1', tileCenter(4, 0)),
    build: (world) => buildStorageCrate(world, 'egg', 1),
    isVisible: (buildings) => buildings?.eggStorage1 === true,
  },
  eggStorage2: {
    position: padCenter('egg-storage-2', tileCenter(4, 1)),
    build: (world) => buildStorageCrate(world, 'egg', 2),
    isVisible: (buildings) => buildings?.eggStorage2 === true,
  },
  breadStorage1: {
    position: padCenter('bread-storage-1', tileCenter(2, 3)),
    build: (world) => buildStorageCrate(world, 'bread', 1),
    isVisible: (buildings) => buildings?.breadStorage1 === true,
  },
  breadStorage2: {
    position: padCenter('bread-storage-2', tileCenter(2, 4)),
    build: (world) => buildStorageCrate(world, 'bread', 2),
    isVisible: (buildings) => buildings?.breadStorage2 === true,
  },
  milkStorage1: {
    position: padCenter('milk-storage-1', tileCenter(-8, 8)),
    build: (world) => buildMilkStorage(world, 1),
    isVisible: (buildings) => buildings?.milkStorage1 === true,
  },
  milkStorage2: {
    position: padCenter('milk-storage-2', tileCenter(-8, 9)),
    build: (world) => buildMilkStorage(world, 2),
    isVisible: (buildings) => buildings?.milkStorage2 === true,
  },
};

/**
 * One prop set per world: `scene.ts` calls `createUpgradeProps(world)` and
 * `createStationViews(world)` also asks for it, so both views share the same
 * groups (synced from full `GameState` in `syncStations`, where building and
 * storage flags are available every frame).
 */
const PROP_VIEWS = new WeakMap<FarmWorld, UpgradePropsView>();

export function createUpgradeProps(world: FarmWorld): UpgradePropsView {
  const cached = PROP_VIEWS.get(world);
  if (cached) {
    return cached;
  }
  const props = {} as Record<FarmPropId, THREE.Group>;
  for (const id of Object.keys(PROP_SPECS) as FarmPropId[]) {
    const spec = PROP_SPECS[id];
    const root = spec.build(world);
    root.name = `prop-${id}`;
    root.position.set(spec.position.x, 0, spec.position.z);
    root.visible = false;
    world.scene.add(root);
    props[id] = root;
  }
  const coldCellar = props.coldCellar;
  const churnProgress = createProgressBar(world, {
    parent: coldCellar,
    position: [0, 1.35, 0],
    width: 0.7,
    fillProgram: world.materials.butter,
  });
  const view = { props, churnProgress, world };
  PROP_VIEWS.set(world, view);
  return view;
}

/**
 * Updates the cold cellar churn bar. Hidden while the cellar is unbuilt or
 * there is nothing to churn (state `idle`).
 */
export function syncColdCellarChurnBar(
  view: UpgradePropsView,
  status: { ratio: number; state: ProgressBarState },
  elapsed: number,
): void {
  const built = view.props.coldCellar.visible;
  updateWorldBar(
    view.churnProgress,
    built ? status.ratio : 0,
    'fill',
    built ? { elapsed, state: status.state } : { state: 'idle' },
  );
}

/**
 * Shows each prop from its building/decor flag. Visibility is driven from the
 * full `GameState` (see `syncStations`); passing only `upgrades` (the legacy
 * scene.ts call) leaves the props to the station sync so they are never
 * toggled twice per frame.
 */
export function syncUpgradeProps(
  view: UpgradePropsView,
  state: GameState | UpgradeLevels,
): void {
  if (!('buildings' in state)) {
    return;
  }
  const buildings = state.buildings;
  for (const id of Object.keys(view.props) as FarmPropId[]) {
    view.props[id].visible = PROP_SPECS[id].isVisible(buildings);
  }
}
