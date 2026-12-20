import * as THREE from 'three';
import type { UpgradeLevels } from '../game';
import { tileCenter } from '../game/grid';
import { UPGRADE_PROP_TILES, type UpgradePropId } from '../game/tile-map';
import { addMesh } from './mesh';
import type { FarmWorld } from './world';

/**
 * Small physical props that appear on the farm when one of the newer upgrade
 * tracks reaches level 2 (the first purchased upgrade). They are render-only:
 * collision, pathfinding and purchases stay driven by the tile map and state.
 */
export interface UpgradePropsView {
  props: Record<UpgradePropId, THREE.Group>;
}

const PROP_VISIBILITY_LEVEL: Record<UpgradePropId, keyof UpgradeLevels> = {
  coldCellar: 'coldCellar',
  irrigation: 'irrigation',
  guardDog: 'guardDog',
  marketing: 'marketing',
  bakery: 'bakery',
  dairy: 'dairy',
};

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

function buildIrrigation(world: FarmWorld): THREE.Group {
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

function buildGuardDog(world: FarmWorld): THREE.Group {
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

function buildMarketing(world: FarmWorld): THREE.Group {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  // Tall roadside billboard on two posts.
  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.woodDark,
      position: [side * 0.44, 0.72, 0],
      scale: [0.1, 1.44, 0.1],
    });
  }
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.awningCream,
    position: [0, 1.5, 0],
    scale: [1.32, 0.72, 0.08],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.marketAwningA,
    position: [0, 1.72, 0.045],
    scale: [1.16, 0.16, 0.04],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.corn,
    position: [0, 1.42, 0.045],
    scale: [0.72, 0.18, 0.04],
  });
  return root;
}

function buildBakeryOven(world: FarmWorld): THREE.Group {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  // Wood-fired brick oven beside the bakery annex.
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.bakeryWall,
    position: [0, 0.42, 0],
    scale: [0.72, 0.84, 0.72],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.gable,
    program: materials.barnRoofDark,
    position: [0, 0.98, 0],
    scale: [0.82, 0.38, 0.82],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.barnWindow,
    position: [0, 0.44, 0.37],
    scale: [0.34, 0.32, 0.04],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.box,
    program: materials.kitchenFire,
    position: [0, 0.4, 0.39],
    scale: [0.24, 0.18, 0.03],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.cylinder,
    program: materials.barnTrim,
    position: [0.24, 1.34, -0.16],
    scale: [0.16, 0.72, 0.16],
  });
  return root;
}

function buildDairyChurn(world: FarmWorld): THREE.Group {
  const { gl, geometries, materials } = world;
  const root = new THREE.Group();
  // Churn barrel with a butter tub and milk can beside it.
  addMesh(gl, {
    parent: root,
    geometry: geometries.cylinder,
    program: materials.woodDark,
    position: [0, 0.34, 0],
    scale: [0.42, 0.68, 0.42],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.cylinder,
    program: materials.siloBand,
    position: [0, 0.2, 0],
    scale: [0.46, 0.06, 0.46],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.cylinder,
    program: materials.siloBand,
    position: [0, 0.52, 0],
    scale: [0.44, 0.06, 0.44],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.cylinder,
    program: materials.silo,
    position: [0.48, 0.26, 0.18],
    scale: [0.26, 0.5, 0.26],
  });
  addMesh(gl, {
    parent: root,
    geometry: geometries.cylinder,
    program: materials.siloBand,
    position: [0.48, 0.52, 0.18],
    scale: [0.22, 0.07, 0.22],
  });
  return root;
}

const BUILDERS: Record<UpgradePropId, (world: FarmWorld) => THREE.Group> = {
  coldCellar: buildColdCellar,
  irrigation: buildIrrigation,
  guardDog: buildGuardDog,
  marketing: buildMarketing,
  bakery: buildBakeryOven,
  dairy: buildDairyChurn,
};

export function createUpgradeProps(world: FarmWorld): UpgradePropsView {
  const props = {} as Record<UpgradePropId, THREE.Group>;
  for (const id of Object.keys(UPGRADE_PROP_TILES) as UpgradePropId[]) {
    const tile = UPGRADE_PROP_TILES[id];
    const point = tileCenter(tile.tx, tile.tz);
    const root = BUILDERS[id](world);
    root.name = `prop-${id}`;
    root.position.set(point.x, 0, point.z);
    root.visible = false;
    // Mark every descendant as runtime-only so the showcase/export pass does
    // not strip them and runtime GLB mounts never hide them.
    root.traverse((object) => {
      object.userData.eggTowerProp = true;
    });
    world.scene.add(root);
    props[id] = root;
  }
  return { props };
}

/** Shows each prop once its upgrade track has been bought (level >= 2). */
export function syncUpgradeProps(
  view: UpgradePropsView,
  upgrades: UpgradeLevels,
): void {
  for (const id of Object.keys(view.props) as UpgradePropId[]) {
    const track = PROP_VISIBILITY_LEVEL[id];
    view.props[id].visible = upgrades[track] > 1;
  }
}
