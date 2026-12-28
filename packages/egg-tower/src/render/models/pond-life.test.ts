import * as THREE from 'three';
import { farmConfig } from '#/config';
import { createInitialState } from '#/game';
import { FARM_LAYOUT } from '#/game/layout/positions';
import { createFarmWorld } from '#/render/core/world';
import { createPondLife, syncPondLife } from './pond-life';

class FakeContext2D {
  public font = '';
  public fillStyle = '';
  public strokeStyle = '';
  public lineJoin = '';
  public lineWidth = 0;
  public textAlign = '';
  public textBaseline = '';

  public clearRect(): void {}
  public beginPath(): void {}
  public roundRect(): void {}
  public fill(): void {}
  public fillText(): void {}
  public strokeText(): void {}
  public measureText(text: string): { width: number } {
    return { width: text.length * 10 };
  }
}

function installFakeDocument(): () => void {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const createElement = () => {
    const record: { width: number; height: number } = { width: 0, height: 0 };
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
        return new FakeContext2D();
      },
    };
    return canvas;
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

const FEED_LABEL = {
  title: 'Feed fish',
  cost: '1 wheat',
  lockedLabel: 'Bring 1 wheat',
};

function withPondFlags(
  overrides: Partial<ReturnType<typeof createInitialState>['buildings']>,
) {
  const base = createInitialState();
  return {
    ...base,
    buildings: { ...base.buildings, ...overrides },
  };
}

describe('pond life view', () => {
  it('hides the duck and fish until they are purchased', () => {
    const restore = installFakeDocument();
    try {
      const world = createFarmWorld(null);
      const life = createPondLife(world);
      const state = createInitialState();
      syncPondLife(life, {
        state,
        events: [],
        elapsed: 0,
        deltaSeconds: 0.05,
        feedLabel: FEED_LABEL,
      });
      expect(life.duck.visible).toBe(false);
      expect(life.fish.every((mesh) => !mesh.visible)).toBe(true);
      expect(life.feedLabel.group.visible).toBe(false);

      const stocked = withPondFlags({ pondDuck: true, pondFish: true });
      syncPondLife(life, {
        state: stocked,
        events: [],
        elapsed: 0.1,
        deltaSeconds: 0.05,
        feedLabel: FEED_LABEL,
      });
      expect(life.duck.visible).toBe(true);
      expect(life.fish.every((mesh) => mesh.visible)).toBe(true);
      world.dispose();
    } finally {
      restore();
    }
  });

  it('shows the feed label only once the pier and fish are owned', () => {
    const restore = installFakeDocument();
    try {
      const world = createFarmWorld(null);
      const life = createPondLife(world);
      const state = withPondFlags({ pondFish: true });
      syncPondLife(life, {
        state,
        events: [],
        elapsed: 0,
        deltaSeconds: 0.05,
        feedLabel: FEED_LABEL,
      });
      expect(life.feedLabel.group.visible).toBe(false);

      const withPier = withPondFlags({ pondFish: true, pierBuilt: true });
      syncPondLife(life, {
        state: withPier,
        events: [],
        elapsed: 0.1,
        deltaSeconds: 0.05,
        feedLabel: FEED_LABEL,
      });
      expect(life.feedLabel.group.visible).toBe(true);
      expect(life.feedLabel.group.position.x).toBeCloseTo(
        FARM_LAYOUT.pondFeed.x,
        5,
      );
      world.dispose();
    } finally {
      restore();
    }
  });

  it('spawns crumbs, splashes and fish convergence on a pond-fed event', () => {
    const restore = installFakeDocument();
    try {
      const world = createFarmWorld(null);
      const life = createPondLife(world);
      const state = withPondFlags({
        pondFish: true,
        pondDuck: false,
        pierBuilt: true,
      });
      const { pondFeed } = FARM_LAYOUT;
      syncPondLife(life, {
        state,
        events: [
          {
            type: 'pond-fed',
            x: pondFeed.x,
            z: pondFeed.z,
            count: farmConfig.pond.feedCrumbCount,
          },
        ],
        elapsed: 0,
        deltaSeconds: 0.05,
        feedLabel: FEED_LABEL,
      });
      expect(life.fishSchool.every((fish) => fish.mill > 0)).toBe(true);
      const activeCrumbs = () =>
        life.crumbs.filter((crumb) => crumb.active).length;
      expect(activeCrumbs()).toBe(farmConfig.pond.feedCrumbCount);

      // Advance past every crumb landing and ripple lifetime.
      for (let step = 0; step < 60; step += 1) {
        syncPondLife(life, {
          state,
          events: [],
          elapsed: (step + 1) * 0.05,
          deltaSeconds: 0.05,
          feedLabel: FEED_LABEL,
        });
      }
      expect(activeCrumbs()).toBe(0);
      expect(life.ripples.every((ripple) => !ripple.active)).toBe(true);
      expect(life.fish.every((mesh) => mesh instanceof THREE.Group)).toBe(true);
      world.dispose();
    } finally {
      restore();
    }
  });
});
