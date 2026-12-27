import * as THREE from 'three';
import {
  buildNavGrid,
  buildSurfaceMap,
  type GameState,
  NAV_DRIVE,
  NAV_SWIM,
  NAV_WALK,
  type NavGrid,
  permissionsAt,
} from '../../game';

/**
 * REDPILL navigation-permission layer: one InstancedMesh of quads, one per
 * occupied surface cell, coloured by the unified nav permission bits:
 *   green  = walkable
 *   amber  = driveable
 *   blue   = swimmable
 *   red    = blocked (surface cell with no permission)
 *
 * Rebuilt only when the permission grid changes (built buildings/lamps/truck),
 * so the per-frame cost is a single `visible` check.
 */
export interface RedpillNavLayer {
  mesh: THREE.InstancedMesh;
  material: THREE.MeshBasicMaterial;
  /** Builds/updates the instance matrices+colors for the given state. */
  rebuild(state: GameState): void;
}

const QUAD_Y = 0.028;
const QUAD_SCALE = 0.92;

function colorForPermissions(bits: number): [number, number, number] {
  if ((bits & NAV_WALK) !== 0) {
    return [0.22, 0.78, 0.36];
  }
  if ((bits & NAV_DRIVE) !== 0) {
    return [0.95, 0.72, 0.2];
  }
  if ((bits & NAV_SWIM) !== 0) {
    return [0.25, 0.6, 0.95];
  }
  return [0.88, 0.25, 0.25];
}

function gridSignature(grid: NavGrid): string {
  // Cheap fingerprint of the permission table so rebuilds happen only when the
  // collider layout changes (a new build, lamp, or truck phase move).
  let hash = 2166136261;
  for (let index = 0; index < grid.permissions.length; index += 1) {
    hash ^= grid.permissions[index] ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return `${grid.cols}x${grid.rows}:${hash >>> 0}`;
}

export function createRedpillNavLayer(
  parent: THREE.Object3D,
  maxInstances: number,
): RedpillNavLayer {
  const geometry = new THREE.PlaneGeometry(
    QUAD_SCALE * 1,
    QUAD_SCALE * 1,
    1,
    1,
  );
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    toneMapped: false,
  });
  material.userData.eggTowerOwned = true;
  const mesh = new THREE.InstancedMesh(geometry, material, maxInstances);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(
    new Float32Array(maxInstances * 3),
    3,
  );
  mesh.count = 0;
  mesh.visible = false;
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  parent.add(mesh);

  let surfaceMap: ReturnType<typeof buildSurfaceMap> | null = null;
  let lastSignature = '';

  return {
    mesh,
    material,
    rebuild(state: GameState) {
      if (!surfaceMap || surfaceMap.seed !== state.islandSeed) {
        surfaceMap = buildSurfaceMap(state.islandSeed);
        lastSignature = '';
      }
      const grid = buildNavGrid(surfaceMap, state);
      const signature = gridSignature(grid);
      if (signature === lastSignature) {
        return;
      }
      lastSignature = signature;
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      let index = 0;
      for (const key of surfaceMap.cells.keys()) {
        if (index >= maxInstances) {
          break;
        }
        const [txRaw, tzRaw] = key.split(',');
        const tx = Number(txRaw);
        const tz = Number(tzRaw);
        dummy.position.set(tx + 0.5, QUAD_Y, tz + 0.5);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
        const [r, g, b] = colorForPermissions(permissionsAt(grid, tx, tz));
        color.setRGB(r, g, b);
        mesh.setColorAt(index, color);
        index += 1;
      }
      mesh.count = index;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}

export function disposeRedpillNavLayer(layer: RedpillNavLayer): void {
  layer.mesh.geometry.dispose();
  layer.material.dispose();
  layer.mesh.dispose?.();
}
