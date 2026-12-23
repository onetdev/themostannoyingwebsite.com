import {
  COOP_PLOT_HALF_DEPTH,
  COOP_PLOT_HALF_WIDTH,
  COOP_YARD_ROAM,
} from '../../game';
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
});
