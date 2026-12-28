import { CHICKEN_YARD_FENCE_RUNS, tileRectToWorld } from '#/game';
import {
  COOP_PLOT_HALF_DEPTH,
  COOP_PLOT_HALF_WIDTH,
  COOP_YARD_ROAM,
  FARM_LAYOUT,
} from '#/game/layout/positions';
import { COOP_SIGN_TEXT, getCoopYardLayout } from './coop-model';

describe('single coop yard layout', () => {
  it('derives the expanded yard fence from the coop layout constants', () => {
    const layout = getCoopYardLayout();
    expect(layout.halfWidth).toBe(COOP_PLOT_HALF_WIDTH);
    expect(layout.halfDepth).toBe(COOP_PLOT_HALF_DEPTH);
    // The west fence gate leaves the 1-tile opening at the target map cell.
    expect(layout.gateMinZ).toBeGreaterThan(-layout.halfDepth);
    expect(layout.gateMaxZ).toBeLessThan(layout.halfDepth);
    expect(layout.gateMinZ).toBeLessThan(layout.gateMaxZ);
    // The sign sits on the front fence, outside the chicken roam bounds.
    expect(layout.signZ).toBeGreaterThan(COOP_YARD_ROAM.maxZ);
    expect(COOP_SIGN_TEXT).toBe('Coop');
  });

  it('keeps the shared yard fence runs inside the 8×6 coop bounds', () => {
    const coop = FARM_LAYOUT.coops[0];
    if (!coop) throw new Error('expected a single coop');
    const yard = tileRectToWorld(FARM_LAYOUT.chickenArea);
    expect(yard.maxX - yard.minX).toBe(8);
    expect(yard.maxZ - yard.minZ).toBe(6);
    expect(CHICKEN_YARD_FENCE_RUNS.length).toBeGreaterThan(0);
    for (const run of CHICKEN_YARD_FENCE_RUNS) {
      const bounds = tileRectToWorld(run);
      expect(bounds.minX).toBeGreaterThanOrEqual(yard.minX - 1e-6);
      expect(bounds.maxX).toBeLessThanOrEqual(yard.maxX + 1e-6);
      expect(bounds.minZ).toBeGreaterThanOrEqual(yard.minZ - 1e-6);
      expect(bounds.maxZ).toBeLessThanOrEqual(yard.maxZ + 1e-6);
    }
    // The shared layout still reports the same west gate opening.
    const gate = CHICKEN_YARD_FENCE_RUNS.find(
      (run) => run.id === 'fence-chicken-w1',
    );
    expect(gate).toBeDefined();
    if (gate) {
      expect(tileRectToWorld(gate).maxZ).toBeCloseTo(
        coop.z + getCoopYardLayout().gateMinZ,
        5,
      );
    }
  });
});
