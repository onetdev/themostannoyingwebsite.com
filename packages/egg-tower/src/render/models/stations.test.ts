import type * as THREE from 'three';
import { renderConfig } from '#/config';
import { createInitialState, type GameState, TILE_PLACEMENTS } from '#/game';
import { resetBillboardRegistry } from '#/render/camera/camera-state';
import { FOOTPRINT_PIXELS_PER_TILE } from '#/render/core/draw-sprite';
import { createFarmWorld } from '#/render/core/world';
import { makeStationFormatter } from './station-label';
import { createStationViews, syncStations } from './stations';

class FakeContext2D {
  public font = '';
  public fillStyle = '';
  public strokeStyle = '';
  public lineJoin = '';
  public lineWidth = 0;
  public textAlign = '';
  public textBaseline = '';
  public globalAlpha = 1;

  public clearRect(): void {}
  public beginPath(): void {}
  public roundRect(): void {}
  public fill(): void {}
  public stroke(): void {}
  public fillText(): void {}
  public strokeText(): void {}
  public setLineDash(): void {}
  public save(): void {}
  public restore(): void {}
  public translate(): void {}
  public scale(): void {}
  public arc(): void {}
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

class FakePath2D {
  constructor(public readonly path: string) {}
}

const format = makeStationFormatter((station) => ({ title: station.id }));

function initialStateWith(
  buildings: Partial<GameState['buildings']>,
): GameState {
  const state = createInitialState();
  return {
    ...state,
    buildings: { ...state.buildings, ...buildings },
  };
}

describe('station views', () => {
  beforeEach(() => {
    resetBillboardRegistry();
    (globalThis as { Path2D?: unknown }).Path2D = FakePath2D;
  });

  it('renders building plots as sized dashed footprint layers with billboard labels', () => {
    const restore = installFakeDocument();
    try {
      const world = createFarmWorld(null);
      const stations = createStationViews(world);
      syncStations(stations, initialStateWith({ barnBuilt: true }), format);
      const cattle = stations.views.find((view) => view.id === 'cattle-area');
      expect(cattle).toBeDefined();
      if (!cattle) throw new Error('missing cattle view');

      // Footprint mesh is visible and matches the authored yard rect scale.
      expect(cattle.footprintMesh.visible).toBe(true);
      expect(cattle.footprintMesh.scale.x).toBeCloseTo(
        TILE_PLACEMENTS.cattleArea.tw / renderConfig.world.groundWidth,
        6,
      );
      expect(cattle.footprintMesh.scale.y).toBeCloseTo(
        TILE_PLACEMENTS.cattleArea.td / renderConfig.world.groundDepth,
        6,
      );
      // The canvas sized itself to the plot footprint in pixels per tile.
      expect(cattle.footprintCanvas.canvas.width).toBe(
        TILE_PLACEMENTS.cattleArea.tw * FOOTPRINT_PIXELS_PER_TILE,
      );
      expect(cattle.footprintCanvas.canvas.height).toBe(
        TILE_PLACEMENTS.cattleArea.td * FOOTPRINT_PIXELS_PER_TILE,
      );
      // Plot label is an upright billboard, not a flat ground label.
      expect(cattle.labelMesh.position.y).toBeGreaterThan(0.1);
      expect(cattle.labelMesh.rotation.order).toBe('YXZ');
      expect(cattle.isBillboard).toBe(true);

      // Plot progress lives inside the billboard canvas; the separate ground
      // progress bar stays hidden for plots.
      expect(cattle.progress.group.visible).toBe(false);

      // Non-plot pads keep the 1×1 squircle and flat label.
      const upgrade = stations.views.find(
        (view) => view.id === 'upgrade-trash',
      );
      expect(upgrade?.footprintMesh.visible).toBe(false);
      expect(upgrade?.isBillboard).toBe(false);
      expect(upgrade?.labelMesh.rotation.x).toBeCloseTo(-Math.PI / 2, 6);
      expect(upgrade?.progress.width).toBeCloseTo(0.7425, 6);

      world.dispose();
    } finally {
      restore();
    }
  });

  it('reuses the same view when a plot turns from unbuilt to built', () => {
    const restore = installFakeDocument();
    try {
      const world = createFarmWorld(null);
      const stations = createStationViews(world);
      const unbuilt = initialStateWith({ barnBuilt: true });
      syncStations(stations, unbuilt, format);
      const bakery = stations.views.find((view) => view.id === 'bakery');
      expect(bakery?.group.visible).toBe(true);
      expect(bakery?.isFootprint).toBe(true);
      expect(bakery?.isBillboard).toBe(true);
      expect(bakery?.footprintCanvas.canvas.width).toBe(
        TILE_PLACEMENTS.bakery.tw * FOOTPRINT_PIXELS_PER_TILE,
      );

      const built = initialStateWith({ barnBuilt: true, bakery: true });
      syncStations(stations, built, format);
      const sameBakery = stations.views.find((view) => view.id === 'bakery');
      expect(sameBakery).toBe(bakery);
      expect(sameBakery?.group.visible).toBe(false);

      // The upgraded barn keeps the kitchen station; the 1×1 silo upgrade pad
      // is still a pad, not a footprint.
      const siloUpgrade = stations.views.find(
        (view) => view.id === 'upgrade-silo',
      );
      expect(siloUpgrade?.isFootprint).toBe(false);
      world.dispose();
    } finally {
      restore();
    }
  });

  it('engages the plot opacity only after the dwell and never when locked', () => {
    const restore = installFakeDocument();
    try {
      const world = createFarmWorld(null);
      const stations = createStationViews(world);
      const base = initialStateWith({ barnBuilt: true });
      const cattleKey = (state: GameState) => {
        syncStations(stations, state, format);
        return stations.views.find((view) => view.id === 'cattle-area')
          ?.footprintSprite.lastDrawKey;
      };

      // Standing on the plot but before the dwell: base opacity.
      const beforeDwell: GameState = {
        ...base,
        purchaseDwell: { stationId: 'cattle-area', elapsed: 0.2 },
      };
      const baseKey = cattleKey(beforeDwell);
      expect(baseKey).not.toContain('|true');

      // Dwell satisfied: engaged opacity is baked into the draw key.
      const dwelling: GameState = {
        ...base,
        purchaseDwell: { stationId: 'cattle-area', elapsed: 1 },
      };
      const engagedKey = cattleKey(dwelling);
      expect(engagedKey).toContain('|true');
      expect(engagedKey).not.toBe(baseKey);

      // Locked data center stays at base opacity even with a dwell timer.
      const lockedBase = cattleKey(createInitialState());
      const lockedDwelling = cattleKey({
        ...createInitialState(),
        purchaseDwell: { stationId: 'data-center', elapsed: 5 },
      });
      const dataCenter = stations.views.find(
        (view) => view.id === 'data-center',
      );
      expect(lockedBase).toBeTruthy();
      expect(lockedDwelling).toBe(lockedBase);
      expect(dataCenter?.footprintSprite.lastDrawKey).not.toContain('|true');

      world.dispose();
    } finally {
      restore();
    }
  });

  it('keeps the locked data center as a 5×5 footprint from the start', () => {
    const restore = installFakeDocument();
    try {
      const world = createFarmWorld(null);
      const stations = createStationViews(world);
      syncStations(stations, createInitialState(), format);
      const dataCenter = stations.views.find(
        (view) => view.id === 'data-center',
      );
      expect(dataCenter?.group.visible).toBe(true);
      expect(dataCenter?.isFootprint).toBe(true);
      expect(dataCenter?.footprintMesh.visible).toBe(true);
      expect(dataCenter?.footprintCanvas.canvas.width).toBe(
        TILE_PLACEMENTS.datacenter.tw * FOOTPRINT_PIXELS_PER_TILE,
      );
      const mesh = dataCenter?.labelMesh as THREE.Mesh | undefined;
      expect(mesh).toBeDefined();
      world.dispose();
    } finally {
      restore();
    }
  });
});
