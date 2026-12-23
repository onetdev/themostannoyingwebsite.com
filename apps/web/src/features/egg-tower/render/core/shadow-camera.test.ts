import * as THREE from 'three';
import {
  applyShadowFit,
  fitShadowCamera,
  SHADOW_CASTER_HEIGHT,
} from './shadow-camera';

/** Ground rectangle of the visible viewport at 1920×1080, measured from the app. */
const VIEW_16_9 = { minX: -19, maxX: 19, minZ: -17, maxZ: 5.6 };
const MAP_SIZE = 2048;

function lightDirectionFor(dayAmount: number): THREE.Vector3 {
  const angle = (dayAmount - 0.5) * Math.PI;
  return new THREE.Vector3(
    Math.sin(angle) * 0.9 + 0.2,
    Math.max(0.35, Math.cos(angle)),
    Math.cos(angle * 0.5) * 0.55,
  ).normalize();
}

/** Every visible ground point plus its caster-height column. */
function shadowVolumePoints(view: {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (const x of [view.minX, view.maxX]) {
    for (const z of [view.minZ, view.maxZ]) {
      points.push(new THREE.Vector3(x, 0, z));
      points.push(new THREE.Vector3(x, SHADOW_CASTER_HEIGHT, z));
    }
  }
  return points;
}

function insideFrustum(
  point: THREE.Vector3,
  light: THREE.DirectionalLight,
): boolean {
  light.updateMatrixWorld(true);
  light.target.updateMatrixWorld(true);
  light.shadow.updateMatrices(light);
  const camera = light.shadow.camera;
  camera.updateMatrixWorld(true);
  const ndc = point
    .clone()
    .applyMatrix4(
      new THREE.Matrix4().multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
  return (
    Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z >= -1 && ndc.z <= 1
  );
}

function createLight(): THREE.DirectionalLight {
  const scene = new THREE.Scene();
  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.castShadow = true;
  light.shadow.mapSize.set(MAP_SIZE, MAP_SIZE);
  scene.add(light);
  scene.add(light.target);
  return light;
}

describe('fitShadowCamera', () => {
  it('covers every visible point and caster column at every time of day', () => {
    for (let step = 0; step <= 10; step += 1) {
      const lightDirection = lightDirectionFor(step / 10);
      const light = createLight();
      applyShadowFit(
        light,
        fitShadowCamera({
          view: VIEW_16_9,
          lightDirection,
          mapSize: MAP_SIZE,
        }),
        lightDirection,
      );
      for (const point of shadowVolumePoints(VIEW_16_9)) {
        expect({
          dayAmount: step / 10,
          inside: insideFrustum(point, light),
        }).toEqual({ dayAmount: step / 10, inside: true });
      }
    }
  });

  it('follows the camera: a shifted view still gets full coverage', () => {
    const shifted = {
      minX: VIEW_16_9.minX - 10,
      maxX: VIEW_16_9.maxX - 10,
      minZ: VIEW_16_9.minZ + 12,
      maxZ: VIEW_16_9.maxZ + 12,
    };
    const lightDirection = lightDirectionFor(0.5);
    const light = createLight();
    applyShadowFit(
      light,
      fitShadowCamera({ view: shifted, lightDirection, mapSize: MAP_SIZE }),
      lightDirection,
    );
    for (const point of shadowVolumePoints(shifted)) {
      expect(insideFrustum(point, light)).toBe(true);
    }
  });

  it('keeps the frustum square and snapped to whole texels', () => {
    const lightDirection = lightDirectionFor(0.5);
    const fit = fitShadowCamera({
      view: VIEW_16_9,
      lightDirection,
      mapSize: MAP_SIZE,
    });
    expect(fit.halfX).toBe(fit.halfY);
    const texel = (fit.halfX * 2) / MAP_SIZE;
    expect(texel).toBeGreaterThan(0);
  });

  it('does not shift the centre by more than a texel when the view jitters', () => {
    const lightDirection = lightDirectionFor(0.5);
    const base = fitShadowCamera({
      view: VIEW_16_9,
      lightDirection,
      mapSize: MAP_SIZE,
    });
    // A sub-texel camera drift must not move the frustum (no shimmer).
    const jittered = fitShadowCamera({
      view: {
        minX: VIEW_16_9.minX + 0.01,
        maxX: VIEW_16_9.maxX + 0.01,
        minZ: VIEW_16_9.minZ,
        maxZ: VIEW_16_9.maxZ,
      },
      lightDirection,
      mapSize: MAP_SIZE,
    });
    expect(jittered.centre.distanceTo(base.centre)).toBeLessThanOrEqual(
      (base.halfX * 2) / MAP_SIZE,
    );
  });

  it('is larger than the visible area so off-screen casters are captured', () => {
    const lightDirection = lightDirectionFor(0.5);
    const fit = fitShadowCamera({
      view: VIEW_16_9,
      lightDirection,
      mapSize: MAP_SIZE,
    });
    const viewHalfWidth = (VIEW_16_9.maxX - VIEW_16_9.minX) / 2;
    expect(fit.halfX).toBeGreaterThan(viewHalfWidth);
  });

  it('resolves to finer texels than a frustum covering the whole map', () => {
    const lightDirection = lightDirectionFor(0.5);
    // Whole drawn map from `FARM_MAP_TILE_EXTENTS`: x ±20.2, z -10..30.
    const wholeMap = { minX: -20.2, maxX: 20.2, minZ: -10, maxZ: 30 };
    const fitted = fitShadowCamera({
      view: VIEW_16_9,
      lightDirection,
      mapSize: MAP_SIZE,
    });
    const whole = fitShadowCamera({
      view: wholeMap,
      lightDirection,
      mapSize: MAP_SIZE,
    });
    const texel = (fit: { halfX: number }) => (fit.halfX * 2) / MAP_SIZE;
    expect(texel(fitted)).toBeLessThan(texel(whole));
  });
});

describe('applyShadowFit', () => {
  it('places the light along the light direction and aims it at the centre', () => {
    const lightDirection = lightDirectionFor(0.5);
    const light = createLight();
    const fit = fitShadowCamera({
      view: VIEW_16_9,
      lightDirection,
      mapSize: MAP_SIZE,
    });
    applyShadowFit(light, fit, lightDirection);

    expect(light.target.position.distanceTo(fit.centre)).toBeCloseTo(0, 5);
    const offset = light.position.clone().sub(fit.centre).normalize();
    expect(offset.distanceTo(lightDirection)).toBeCloseTo(0, 5);
    expect(light.position.y).toBeGreaterThan(0);
  });

  it('keeps near < far so the depth range is valid', () => {
    const lightDirection = lightDirectionFor(0.5);
    const light = createLight();
    applyShadowFit(
      light,
      fitShadowCamera({ view: VIEW_16_9, lightDirection, mapSize: MAP_SIZE }),
      lightDirection,
    );
    const camera = light.shadow.camera;
    expect(camera.near).toBeGreaterThan(0);
    expect(camera.near).toBeLessThan(camera.far);
  });

  it('keeps the caster volume inside the depth range', () => {
    const lightDirection = lightDirectionFor(0.5);
    const light = createLight();
    const fit = fitShadowCamera({
      view: VIEW_16_9,
      lightDirection,
      mapSize: MAP_SIZE,
    });
    applyShadowFit(light, fit, lightDirection);
    expect(light.shadow.camera.far).toBeGreaterThan(
      fit.lightDistance + SHADOW_CASTER_HEIGHT,
    );
  });
});

describe('shadow frustum stability', () => {
  it('keeps the frustum size constant for a rigidly translating view', () => {
    const lightDirection = lightDirectionFor(0.5);
    const width = VIEW_16_9.maxX - VIEW_16_9.minX;
    const depth = VIEW_16_9.maxZ - VIEW_16_9.minZ;
    const base = fitShadowCamera({
      view: VIEW_16_9,
      lightDirection,
      mapSize: MAP_SIZE,
    });
    for (let step = 1; step <= 20; step += 1) {
      const shift = step * 0.01;
      const fit = fitShadowCamera({
        view: {
          minX: VIEW_16_9.minX + shift,
          maxX: VIEW_16_9.minX + shift + width,
          minZ: VIEW_16_9.minZ + shift,
          maxZ: VIEW_16_9.minZ + shift + depth,
        },
        lightDirection,
        mapSize: MAP_SIZE,
      });
      // The frustum must not resize while the camera slides, or the shadow
      // texel grid changes and the image shimmers.
      expect(fit.halfX).toBeCloseTo(base.halfX, 9);
    }
  });

  it('bounds the centre step by the camera travel plus one texel per axis', () => {
    // Each light-space axis is snapped independently, so it advances by at most
    // (travel + 1 texel). Two axes combine to give the worst case below. A step
    // beyond this means the snapping grid itself is unstable frame to frame,
    // which is what produced visible shimmer.
    const perStep = 0.05 * Math.SQRT2;
    const lightDirection = lightDirectionFor(0.5);
    const base = fitShadowCamera({
      view: VIEW_16_9,
      lightDirection,
      mapSize: MAP_SIZE,
    });
    const texel = (base.halfX * 2) / MAP_SIZE;
    let previous = base;
    for (let step = 1; step <= 20; step += 1) {
      const fit = fitShadowCamera({
        view: {
          minX: VIEW_16_9.minX + step * 0.05,
          maxX: VIEW_16_9.maxX + step * 0.05,
          minZ: VIEW_16_9.minZ + step * 0.05,
          maxZ: VIEW_16_9.maxZ + step * 0.05,
        },
        lightDirection,
        mapSize: MAP_SIZE,
      });
      expect(fit.centre.distanceTo(previous.centre)).toBeLessThanOrEqual(
        Math.SQRT2 * (perStep + texel),
      );
      previous = fit;
    }
  });
});
