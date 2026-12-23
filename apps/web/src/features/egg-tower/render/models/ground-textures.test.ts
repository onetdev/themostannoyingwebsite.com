import { FARM_PATH_PATCHES } from '../../game';
import { GROUND_DEPTH, GROUND_WIDTH } from '../core/world';
import {
  createGroundMaterial,
  getGroundTextureLayout,
} from './ground-textures';

interface FakePattern {
  kind: 'pattern';
  image: { width: number; height: number };
}

interface ClipCall {
  rects: Array<[number, number, number, number]>;
}

interface FillRectCall {
  fillStyle: string | FakePattern;
  rect: [number, number, number, number];
}

class FakeCanvasContext {
  fillStyle: string | FakePattern = '#000000';
  strokeStyle = '#000000';
  globalAlpha = 1;
  lineWidth = 1;
  readonly clips: ClipCall[] = [];
  readonly fillRects: FillRectCall[] = [];
  private currentRects: Array<[number, number, number, number]> = [];

  createPattern(
    image: { width: number; height: number },
    _repeat: string,
  ): FakePattern {
    return { kind: 'pattern', image };
  }

  save(): void {}
  restore(): void {}

  beginPath(): void {
    this.currentRects = [];
  }

  rect(x: number, y: number, w: number, h: number): void {
    this.currentRects.push([x, y, w, h]);
  }

  clip(): void {
    this.clips.push({ rects: [...this.currentRects] });
  }

  fillRect(x: number, y: number, w: number, h: number): void {
    this.fillRects.push({
      fillStyle: this.fillStyle,
      rect: [x, y, w, h],
    });
  }

  fill(): void {}
  ellipse(): void {}
  arc(): void {}
  moveTo(): void {}
  lineTo(): void {}
  quadraticCurveTo(): void {}
  stroke(): void {}
}

function createFakeCanvasHost() {
  const contexts: FakeCanvasContext[] = [];
  const canvases: Array<{ canvas: unknown; width: number; height: number }> =
    [];
  const createElement = () => {
    const record: { canvas: unknown; width: number; height: number } = {
      canvas: null,
      width: 0,
      height: 0,
    };
    const canvas = {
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
        record.canvas = canvas;
        const context = new FakeCanvasContext();
        contexts.push(context);
        return context;
      },
    };
    canvases.push(record);
    return canvas;
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      defaultView: {},
      createElement,
    },
  });
  return {
    canvases,
    contexts,
    restore() {
      if (previous) {
        Object.defineProperty(globalThis, 'document', previous);
      } else {
        Reflect.deleteProperty(globalThis, 'document');
      }
    },
  };
}

describe('ground texture layout', () => {
  it('keeps square pixels and stays within the GPU texture limit', () => {
    const layout = getGroundTextureLayout(2048);
    // 2048 / max(GROUND_WIDTH, GROUND_DEPTH) = floor(2048 / 76) = 26.
    expect(layout.pixelsPerUnit).toBe(26);
    expect(layout.width).toBe(GROUND_WIDTH * layout.pixelsPerUnit);
    expect(layout.height).toBe(GROUND_DEPTH * layout.pixelsPerUnit);
    expect(layout.width).toBeLessThanOrEqual(2048);
    expect(layout.height).toBeLessThanOrEqual(2048);

    const larger = getGroundTextureLayout(8192);
    // 8192 / 76 = 107.8 -> 107 whole pixels per unit.
    expect(larger.pixelsPerUnit).toBe(107);
    expect(larger.width / larger.height).toBeCloseTo(
      GROUND_WIDTH / GROUND_DEPTH,
      1,
    );
  });

  it('caps the bake at 8K even on larger GPUs', () => {
    const layout = getGroundTextureLayout(16384);
    expect(Math.max(layout.width, layout.height)).toBeLessThanOrEqual(8192);
    // The cap, not the reported GPU size, decides: a bigger GPU bakes the same.
    expect(layout).toEqual(getGroundTextureLayout(8192));
  });
});

describe('ground materials', () => {
  it('falls back to a flat toon material without a browser canvas', () => {
    const material = createGroundMaterial();
    expect(material.map).toBeNull();
    // Node tests own the material so disposeObject releases it safely.
    expect(material.userData.eggTowerOwned).toBe(true);
  });

  it('bakes grass and the dirt path union into one ground texture', () => {
    const host = createFakeCanvasHost();
    try {
      const maxTextureSize = 1024;
      const layout = getGroundTextureLayout(maxTextureSize);
      const material = createGroundMaterial(maxTextureSize);
      expect(material.name).toBe('ground');
      expect(material.map).not.toBeNull();

      // The baked ground canvas matches the layout, and the three 2D contexts
      // are the ground composite plus the grass and dirt source tiles.
      const { canvases } = host;
      const bakedCanvas = canvases.find(
        (entry) => entry.canvas === material.map?.image,
      );
      expect(bakedCanvas).toMatchObject({
        width: layout.width,
        height: layout.height,
      });
      expect(host.contexts).toHaveLength(3);
      const ground = host.contexts.find((context) => context.clips.length > 0);
      const grass = host.contexts.find(
        (context) =>
          context !== ground &&
          context.fillRects[0]?.rect[2] === layout.grassTileSize,
      );
      const dirt = host.contexts.find(
        (context) =>
          context !== ground &&
          context.fillRects[0]?.rect[2] === layout.pathTileSize,
      );
      expect(ground).toBeDefined();
      expect(grass).toBeDefined();
      expect(dirt).toBeDefined();
      if (!ground || !grass || !dirt) return;
      expect(grass.clips).toHaveLength(0);
      expect(grass.fillRects[0]?.rect).toEqual([
        0,
        0,
        layout.grassTileSize,
        layout.grassTileSize,
      ]);
      expect(dirt.clips).toHaveLength(0);
      expect(dirt.fillRects[0]?.rect).toEqual([
        0,
        0,
        layout.pathTileSize,
        layout.pathTileSize,
      ]);

      // Grass covers the baked canvas; the dirt pattern fills it once through
      // a single clip made of every path rect.
      expect(ground.fillRects[0]?.fillStyle).toMatchObject({
        kind: 'pattern',
        image: { width: layout.grassTileSize, height: layout.grassTileSize },
      });
      expect(ground.fillRects[0]?.rect).toEqual([
        0,
        0,
        layout.width,
        layout.height,
      ]);
      expect(ground.clips).toHaveLength(1);
      expect(ground.clips[0]?.rects).toHaveLength(FARM_PATH_PATCHES.length);

      // Patch rects are world-anchored and pixel-exact.
      const first = FARM_PATH_PATCHES[0];
      const [left, top, width, height] = ground.clips[0]?.rects[0] ?? [
        0, 0, 0, 0,
      ];
      expect(first).toBeDefined();
      if (!first) return;
      expect(left).toBeCloseTo(
        (first.x - first.width / 2 + GROUND_WIDTH / 2) * layout.pixelsPerUnit,
        5,
      );
      expect(top).toBeCloseTo(
        (first.z - first.depth / 2 + GROUND_DEPTH / 2) * layout.pixelsPerUnit,
        5,
      );
      expect(width).toBeCloseTo(first.width * layout.pixelsPerUnit, 5);
      expect(height).toBeCloseTo(first.depth * layout.pixelsPerUnit, 5);

      const trashLink = FARM_PATH_PATCHES.find(
        (patch) =>
          patch.x === 3.5 &&
          patch.z === 20 &&
          patch.width === 1 &&
          patch.depth === 4,
      );
      expect(trashLink).toBeDefined();
      if (!trashLink) return;
      expect(ground.clips[0]?.rects).toContainEqual([
        (trashLink.x - trashLink.width / 2 + GROUND_WIDTH / 2) *
          layout.pixelsPerUnit,
        (trashLink.z - trashLink.depth / 2 + GROUND_DEPTH / 2) *
          layout.pixelsPerUnit,
        trashLink.width * layout.pixelsPerUnit,
        trashLink.depth * layout.pixelsPerUnit,
      ]);

      // The second fill is the dirt pattern covering the whole baked canvas.
      expect(ground.fillRects[1]?.fillStyle).toMatchObject({
        kind: 'pattern',
        image: { width: layout.pathTileSize, height: layout.pathTileSize },
      });
      expect(ground.fillRects[1]?.rect).toEqual([
        0,
        0,
        layout.width,
        layout.height,
      ]);
    } finally {
      host.restore();
    }
  });
});
