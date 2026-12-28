import * as THREE from 'three';
import { addMesh } from '#/render/core/mesh';
import type { FarmWorld } from '#/render/core/world';

export function buildColdCellar(world: FarmWorld): THREE.Group {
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

export function buildWell(world: FarmWorld): THREE.Group {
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

export function buildDogHouse(world: FarmWorld): THREE.Group {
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

export function buildPier(world: FarmWorld): THREE.Group {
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

export const BUSH_CLUMPS: readonly {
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

export function buildBushes(world: FarmWorld): THREE.Group {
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

export function buildStorageCrate(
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

export function buildMilkStorage(world: FarmWorld, tier: 1 | 2): THREE.Group {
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
