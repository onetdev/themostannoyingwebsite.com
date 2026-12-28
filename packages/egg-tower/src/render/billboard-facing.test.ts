import * as THREE from 'three';
import { customersConfig, renderConfig } from '#/config';
import { buildSurfaceMap, createInitialState } from '#/game';
import { FARM_LAYOUT } from '#/game/layout/positions';
import { createCustomerPool, syncCustomers } from './actors/customers';
import { createSalePopups, spawnSalePopups } from './actors/floating-coins';
import { getCameraYaw, resetBillboardRegistry } from './camera/camera-state';
import { createFollowCamera } from './camera/follow-camera';
import { createFarmWorld } from './core/world';
import { createCoop } from './models/buildings';

const TOLERANCE = 1e-9;
/** A billboard must face the rig, not merely yaw with it. */
const FACING_TOLERANCE_RAD = 1e-6;

/**
 * Every billboard the farm currently builds: the coop sign, one order bubble per
 * pooled customer, and a wallet + garnish sale popup. Derived from exported
 * counts so a producer that silently stops billboarding fails the count check
 * instead of quietly shrinking the traversal.
 */
// Every pooled billboard is registered at creation, so all customer bubbles
// and all popup slots are oriented (not just the active ones).
const EXPECTED_BILLBOARDS = 1 + customersConfig.maxRendered + 8 + 8;

/**
 * Headless stand-in for the 2D canvas the label sprites draw into. Node has no
 * `document`, so `createFarmWorld(null)` scenes are built behind this fake; the
 * billboard builders only need the labels to exist, not to look right.
 */
class FakeContext2D {
  public font = '';
  public fillStyle: unknown = '';
  public strokeStyle: unknown = '';
  public lineJoin = '';
  public lineWidth = 0;
  public textAlign = '';
  public textBaseline = '';

  public clearRect(): void {}
  public beginPath(): void {}
  public roundRect(): void {}
  public fill(): void {}
  public stroke(): void {}
  public fillRect(): void {}
  public arc(): void {}
  public ellipse(): void {}
  public moveTo(): void {}
  public lineTo(): void {}
  public closePath(): void {}
  public save(): void {}
  public restore(): void {}
  public translate(): void {}
  public scale(): void {}
  public fillText(): void {}

  public measureText(text: string): { width: number } {
    return { width: text.length * 10 };
  }
}

function installFakeDocument(): () => void {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const createElement = () => {
    const record: { width: number; height: number } = { width: 0, height: 0 };
    return {
      get width() {
        return record.width;
      },
      set width(value: number) {
        record.width = value;
      },
      get height() {
        return record.height;
      },
      set height(value: number) {
        record.height = value;
      },
      getContext() {
        return new FakeContext2D();
      },
    };
  };
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { defaultView: {}, createElement },
  });
  return () => {
    if (previous) {
      Object.defineProperty(globalThis, 'document', previous);
    } else {
      Reflect.deleteProperty(globalThis, 'document');
    }
  };
}

/**
 * Builds every billboard the farm renders, in its live state: the coop sign, one
 * order bubble per pooled customer (after a sync tick, so the per-frame reset is
 * exercised) and both sale-popup variants mid-animation.
 *
 * The three producers below are the complete set of `renderConfig.camera.billboardPitch` users in
 * the feature; `grep renderConfig.camera.billboardPitch` is the source of that claim, and
 * `requireBillboards` asserts the exact count so a fourth producer cannot appear
 * unwired and silently shrink the sweep.
 */
function buildBillboardScene(): {
  world: ReturnType<typeof createFarmWorld>;
  camera: THREE.Camera;
} {
  const world = createFarmWorld(null);

  createCoop(world, { ...FARM_LAYOUT.coops[0], index: 0 });

  const customers = createCustomerPool(world);
  const state = createInitialState();
  syncCustomers(customers, { ...state, elapsed: 0.5 });

  const popups = createSalePopups(world);
  const sale = {
    type: 'sale',
    gross: 10,
    wallet: 10,
    garnish: 2,
    x: 1,
    z: 2,
    isStar: false,
  } as const;
  spawnSalePopups(popups, [sale], 0, getCameraYaw());

  // The real rig, so the facing assertion measures the camera that ships.
  const follow = createFollowCamera(buildSurfaceMap(), 16 / 9);
  follow.resize(1920, 1080);
  follow.snapTo({ x: 0, z: 0 });
  follow.camera.updateMatrixWorld(true);

  return { world, camera: follow.camera };
}

/**
 * Finds billboards by their pitch rather than by object path, so a new builder
 * that spells the rotation differently is still checked.
 */
function findBillboards(root: THREE.Object3D): THREE.Mesh[] {
  const billboards: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (
      object instanceof THREE.Mesh &&
      Math.abs(object.rotation.x - renderConfig.camera.billboardPitch) <
        TOLERANCE
    ) {
      billboards.push(object);
    }
  });
  return billboards;
}

function label(mesh: THREE.Mesh): string {
  return `${mesh.name || '(unnamed)'} y=${mesh.rotation.y} order=${mesh.rotation.order}`;
}

/**
 * Asserts the exact billboard count, failing with the pitches actually present.
 * Jest's `toBeGreaterThan(0)` would only say "received: 0" and hide whether the
 * traversal or the scene broke.
 */
function requireBillboards(root: THREE.Object3D, billboards: THREE.Mesh[]) {
  if (billboards.length === EXPECTED_BILLBOARDS) {
    return;
  }
  const pitches: number[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Object3D && object.rotation.x !== 0) {
      pitches.push(object.rotation.x);
    }
  });
  throw new Error(
    `expected ${EXPECTED_BILLBOARDS} billboards pitched at ` +
      `renderConfig.camera.billboardPitch=${renderConfig.camera.billboardPitch}, found ${billboards.length}. ` +
      `Non-zero rotation.x values in the scene: ${JSON.stringify(pitches)}`,
  );
}

describe('billboard facing under the isometric yaw', () => {
  beforeEach(() => {
    resetBillboardRegistry();
  });

  it('publishes a non-zero yaw equal to the camera yaw', () => {
    // Guards the constant itself: reverting it to 0 would face the billboards
    // down the world Z axis while the camera looks in from the south-west.
    const BILLBOARD_YAW = getCameraYaw();
    expect(BILLBOARD_YAW).not.toBe(0);
    expect(BILLBOARD_YAW).toBeCloseTo(renderConfig.camera.baseYaw, 12);
    expect(BILLBOARD_YAW).toBeCloseTo(-Math.PI / 4, 12);
    // Pitch is the pitch it has always been, so only the yaw has changed.
    expect(renderConfig.camera.billboardPitch).toBeCloseTo(
      -Math.atan(1 / Math.SQRT2),
      12,
    );
  });

  it('yaws every canvas billboard to the camera yaw', () => {
    const restore = installFakeDocument();
    try {
      const { world } = buildBillboardScene();
      const billboards = findBillboards(world.scene);

      // Without this the traversal could pass vacuously on an empty scene.
      requireBillboards(world.scene, billboards);

      const wrongYaw = billboards
        .filter(
          (mesh) => Math.abs(mesh.rotation.y - getCameraYaw()) >= TOLERANCE,
        )
        .map(label);
      expect(wrongYaw).toEqual([]);

      world.dispose();
    } finally {
      restore();
    }
  });

  it('actually faces the follow camera, up vector included', () => {
    const restore = installFakeDocument();
    try {
      const { world, camera } = buildBillboardScene();
      const billboards = findBillboards(world.scene);
      requireBillboards(world.scene, billboards);

      // Orthographic rays are parallel, so the direction to the camera is the
      // negated view direction and is the same for every billboard.
      const toCamera = camera.getWorldDirection(new THREE.Vector3()).negate();
      const cameraRight = new THREE.Vector3()
        .setFromMatrixColumn(camera.matrixWorld, 0)
        .normalize();
      const cameraUp = new THREE.Vector3()
        .setFromMatrixColumn(camera.matrixWorld, 1)
        .normalize();

      const offAxis: string[] = [];
      const rolled: string[] = [];

      for (const mesh of billboards) {
        mesh.updateMatrixWorld(true);
        const quaternion = mesh.getWorldQuaternion(new THREE.Quaternion());
        const normal = new THREE.Vector3(0, 0, 1)
          .applyQuaternion(quaternion)
          .normalize();
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion);

        // 1. The face points at the camera.
        const facingError = Math.acos(
          Math.min(1, Math.max(-1, normal.dot(toCamera))),
        );
        if (facingError >= FACING_TOLERANCE_RAD) {
          offAxis.push(`${label(mesh)} off by ${facingError} rad`);
        }

        // 2. Its up axis is the screen's up axis. This is what the default XYZ
        //    Euler order gets wrong once the camera is yawed: it yaws after
        //    pitching, leaving ~24 degrees of roll at BILLBOARD_YAW.
        const upOnScreen = new THREE.Vector2(
          up.dot(cameraRight),
          up.dot(cameraUp),
        ).normalize();
        if (
          Math.abs(upOnScreen.x) >= 1e-6 ||
          Math.abs(upOnScreen.y - 1) >= 1e-6
        ) {
          rolled.push(`${label(mesh)} up=(${upOnScreen.x}, ${upOnScreen.y})`);
        }
      }

      expect(offAxis).toEqual([]);
      expect(rolled).toEqual([]);

      world.dispose();
    } finally {
      restore();
    }
  });
});
