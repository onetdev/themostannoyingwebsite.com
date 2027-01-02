import * as THREE from 'three';
import {
  buildSurfaceMap,
  generateIslandLayout,
  PERIMETER_FENCE_RUNS,
  TILE_PLACEMENTS,
  type TileRect,
  tileRectToWorld,
} from '#/game';
import { createIslandGeometry } from './island';
import { applyTerrainVertexAO } from './terrain-ao';

function shadeAt(geometry: THREE.BufferGeometry, x: number, z: number): number {
  const position = geometry.getAttribute('position');
  const color = geometry.getAttribute('color');
  for (let index = 0; index < position.count; index += 1) {
    if (
      position.getY(index) === 0 &&
      Math.abs(position.getX(index) - x) < 1e-6 &&
      Math.abs(position.getZ(index) - z) < 1e-6
    ) {
      return color.getX(index);
    }
  }
  throw new Error(`no terrain vertex at ${x},${z}`);
}

describe('baked terrain vertex AO', () => {
  const layout = generateIslandLayout();
  const map = buildSurfaceMap(layout);
  const geometry = createIslandGeometry({ map, layout });

  it('attaches an RGB color attribute to the island geometry', () => {
    const color = geometry.getAttribute('color');
    expect(color).toBeDefined();
    expect(color.itemSize).toBe(3);
    expect(color.count).toBe(geometry.getAttribute('position').count);
  });

  it('darkens the ground next to a perimeter fence run', () => {
    const run = PERIMETER_FENCE_RUNS[0];
    const bounds = tileRectToWorld(run);
    // The farm's north-west tile corner sits directly on the fence strip.
    const corner = shadeAt(
      geometry,
      Math.max(bounds.minX, Math.round(bounds.minX)),
      bounds.minZ,
    );
    expect(corner).toBeLessThan(0.95);
  });

  it('keeps flat open ground at full brightness', () => {
    // The centre of the yard has no fence/tree/shrub within reach.
    const open = shadeAt(geometry, 0, 0);
    expect(open).toBeCloseTo(1, 3);
  });

  it('does not bake AO for purchase-gated yard fences', () => {
    // The yard fences only exist once the chicken area / cattle area is built;
    // the terrain must stay unshaded inside their plots while they are locked.
    const position = geometry.getAttribute('position');
    const color = geometry.getAttribute('color');
    const plots: TileRect[] = [
      TILE_PLACEMENTS.chickenArea,
      TILE_PLACEMENTS.cattleArea,
    ];
    for (let index = 0; index < position.count; index += 1) {
      if (position.getY(index) !== 0) {
        continue;
      }
      const x = position.getX(index);
      const z = position.getZ(index);
      const insidePlot = plots.some((plot) => {
        const bounds = tileRectToWorld(plot);
        return (
          x >= bounds.minX &&
          x <= bounds.maxX &&
          z >= bounds.minZ &&
          z <= bounds.maxZ
        );
      });
      if (insidePlot) {
        expect(color.getX(index)).toBe(1);
      }
    }
  });

  it('keeps the diorama side walls unshaded so the slab reads as its own material', () => {
    const position = geometry.getAttribute('position');
    const color = geometry.getAttribute('color');
    for (let index = 0; index < position.count; index += 1) {
      if (position.getY(index) < 0) {
        expect(color.getX(index)).toBe(1);
      }
    }
  });

  it('writes a color attribute even when applied to a bare plane', () => {
    const plane = new THREE.PlaneGeometry(4, 4);
    applyTerrainVertexAO(plane, layout);
    const color = plane.getAttribute('color');
    expect(color).toBeDefined();
    expect(color.count).toBe(plane.getAttribute('position').count);
    plane.dispose();
  });
});
