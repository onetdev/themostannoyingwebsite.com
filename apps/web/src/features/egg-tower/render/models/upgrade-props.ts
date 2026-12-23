import * as THREE from 'three';
import {
  type BuildingsState,
  FARM_LAYOUT,
  type GameState,
  getPadTile,
  pointAtTile,
  TILE_PLACEMENTS,
  tileCenter,
  tileRectCenter,
  type UpgradeLevels,
  type Vec2,
} from '../../game';
import { addMesh } from '../core/mesh';
import type { FarmWorld } from '../core/world';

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
  world: FarmWorld;
}

interface PropSpec {
  position: Vec2;
  build: (world: FarmWorld) => THREE.Group;
  isVisible: (buildings: BuildingsState | null) => boolean;
}

function buildColdCellar(world: FarmWorld): THREE.Group {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  // Low stone frame and a pair of wooden hatch doors.
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.bakeryWall,
      position: [0, 0.12, side * 0.42],
      scale: [0.86, 0.24, 0.1],
    });
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.woodDark,
      position: [side * 0.21, 0.25, 0],
      scale: [0.38, 0.06, 0.66],
    });
  }
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.cornSoil,
    position: [0, 0.02, 0],
    scale: [0.72, 0.03, 0.68],
  });
  return root;
}

function buildWell(world: FarmWorld): THREE.Group {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  // Well pump post with a spout and a little water trough.
  addMesh(gl, {
    parent: root,
    geometry: geometries.cylinder,
    program: materials.siloBand,
    position: [-0.2, 0.42, -0.1],
    scale: [0.14, 0.84, 0.14],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.barnRoofDark,
    position: [-0.02, 0.8, -0.1],
    scale: [0.46, 0.08, 0.08],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.woodDark,
    position: [0.28, 0.22, 0.18],
    scale: [0.56, 0.24, 0.46],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.water,
    position: [0.28, 0.33, 0.18],
    scale: [0.46, 0.04, 0.36],
  });
  return root;
}

function buildDogHouse(world: FarmWorld): THREE.Group {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  // Doghouse with pitched roof, plus a sitting dog in front.
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.coopPlank,
    position: [-0.18, 0.34, -0.14],
    scale: [0.62, 0.68, 0.56],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.gable,
    program: materials.barnRoof,
    position: [-0.18, 0.78, -0.14],
    scale: [0.76, 0.42, 0.68],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.barnWindow,
    position: [-0.18, 0.28, 0.15],
    scale: [0.3, 0.4, 0.04],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.sphere,
    program: materials.weasel,
    position: [0.42, 0.26, 0.22],
    scale: [0.32, 0.42, 0.36],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.sphere,
    program: materials.weaselTail,
    position: [0.42, 0.48, 0.28],
    scale: [0.26, 0.24, 0.26],
  });
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.sphere,
      program: materials.weasel,
      position: [0.42 + side * 0.11, 0.58, 0.24],
      scale: [0.1, 0.14, 0.08],
    });
  }
  return root;
}

function buildPier(world: FarmWorld): THREE.Group {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  // 4×1 plank deck: two stringers carrying ten slats on posts sunk in the pond.
  for (const z of [-0.3, 0.3]) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.woodDark,
      position: [0, 0.14, z],
      scale: [3.9, 0.08, 0.1],
    });
  }
  for (let index = 0; index < 10; index += 1) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.coopPlank,
      position: [-1.8 + index * 0.4, 0.2, 0],
      scale: [0.34, 0.06, 0.88],
    });
  }
  for (const x of [-1.75, -0.6, 0.6, 1.75]) {
    for (const z of [-0.36, 0.36]) {
      addMesh(gl, {
        parent: root,
        geometry: geometries.cylinder,
        program: materials.woodDark,
        position: [x, 0, z],
        scale: [0.1, 0.62, 0.1],
      });
    }
  }
  return root;
}

const BUSH_CLUMPS: readonly {
  x: number;
  z: number;
  scale: number;
  light: boolean;
}[] = [
  { x: -1.95, z: 0.12, scale: 0.6, light: false },
  { x: -1.48, z: -0.12, scale: 0.74, light: true },
  { x: -0.95, z: 0.16, scale: 0.56, light: false },
  { x: -0.42, z: -0.06, scale: 0.78, light: false },
  { x: 0.16, z: 0.14, scale: 0.62, light: true },
  { x: 0.74, z: -0.16, scale: 0.72, light: false },
  { x: 1.32, z: 0.1, scale: 0.58, light: true },
  { x: 1.9, z: -0.08, scale: 0.66, light: false },
];

function buildBushes(world: FarmWorld): THREE.Group {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  // 5×1 hedge row: overlapping rounded clumps with a few pale blossoms.
  for (const [index, clump] of BUSH_CLUMPS.entries()) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.sphere,
      program: clump.light ? materials.treeCrownLight : materials.treeCrown,
      position: [clump.x, clump.scale * 0.42, clump.z],
      scale: [clump.scale, clump.scale * 0.86, clump.scale * 0.9],
    });
    if (index % 2 === 0) {
      addMesh(gl, {
        parent: root,
        geometry: geometries.sphere,
        program: materials.egg,
        position: [clump.x - 0.1, clump.scale * 0.74, clump.z + 0.1],
        scale: [0.1, 0.1, 0.1],
      });
    }
  }
  return root;
}

function buildStorageCrate(
  world: FarmWorld,
  fill: 'egg' | 'bread',
  tier: 1 | 2,
): THREE.Group {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  const width = tier === 1 ? 0.64 : 0.74;
  const height = tier === 1 ? 0.42 : 0.54;
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.coopPlank,
    position: [0, height / 2, 0],
    scale: [width, height, 0.54],
  });
  for (const y of [height - 0.04, 0.06]) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.woodDark,
      position: [0, y, 0],
      scale: [width + 0.04, 0.06, 0.58],
    });
  }
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.woodDark,
      position: [side * (width / 2 - 0.03), height / 2, 0.28],
      scale: [0.07, height, 0.03],
    });
  }
  const count = tier === 1 ? 3 : 5;
  for (let index = 0; index < count; index += 1) {
    const offsetX = (index - (count - 1) / 2) * 0.17;
    const offsetZ = (index % 2) * 0.1 - 0.05;
    addMesh(gl, {
      parent: root,
      geometry: geometries.sphere,
      program: fill === 'egg' ? materials.egg : materials.cornbread,
      position: [offsetX, height + (fill === 'egg' ? 0.1 : 0.08), offsetZ],
      scale: fill === 'egg' ? [0.16, 0.2, 0.16] : [0.24, 0.16, 0.2],
    });
  }
  return root;
}

function buildMilkStorage(world: FarmWorld, tier: 1 | 2): THREE.Group {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  const count = tier === 1 ? 1 : 2;
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.woodDark,
    position: [0, 0.04, 0],
    scale: [0.62, 0.08, 0.5],
  });
  for (let index = 0; index < count; index += 1) {
    const x = count === 1 ? 0 : (index - 0.5) * 0.32;
    addMesh(gl, {
      parent: root,
      geometry: geometries.cylinder,
      program: materials.silo,
      position: [x, 0.32, 0],
      scale: [0.32, 0.54, 0.32],
    });
    addMesh(gl, {
      parent: root,
      geometry: geometries.cylinder,
      program: materials.siloBand,
      position: [x, 0.6, 0],
      scale: [0.23, 0.08, 0.23],
    });
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.siloBand,
      position: [x, 0.47, 0.15],
      scale: [0.2, 0.22, 0.04],
    });
  }
  return root;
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
    position: padCenter('dog-house', tileCenter(-3, 12)),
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
    position: padCenter('egg-storage-1', tileCenter(4, 9)),
    build: (world) => buildStorageCrate(world, 'egg', 1),
    isVisible: (buildings) => buildings?.eggStorage1 === true,
  },
  eggStorage2: {
    position: padCenter('egg-storage-2', tileCenter(4, 10)),
    build: (world) => buildStorageCrate(world, 'egg', 2),
    isVisible: (buildings) => buildings?.eggStorage2 === true,
  },
  breadStorage1: {
    position: padCenter('bread-storage-1', tileCenter(2, 12)),
    build: (world) => buildStorageCrate(world, 'bread', 1),
    isVisible: (buildings) => buildings?.breadStorage1 === true,
  },
  breadStorage2: {
    position: padCenter('bread-storage-2', tileCenter(2, 13)),
    build: (world) => buildStorageCrate(world, 'bread', 2),
    isVisible: (buildings) => buildings?.breadStorage2 === true,
  },
  milkStorage1: {
    position: padCenter('milk-storage-1', tileCenter(-8, 17)),
    build: (world) => buildMilkStorage(world, 1),
    isVisible: (buildings) => buildings?.milkStorage1 === true,
  },
  milkStorage2: {
    position: padCenter('milk-storage-2', tileCenter(-8, 18)),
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
  const view = { props, world };
  PROP_VIEWS.set(world, view);
  return view;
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
