import { COOP_YARD_ROAM } from '../../game';
import { createChickenWander, stepChickenWander } from './chicken-wander';

describe('chicken forward wander', () => {
  it('moves strictly forward along its heading', () => {
    const start = createChickenWander(0, COOP_YARD_ROAM);
    const next = stepChickenWander(start, 0.1, COOP_YARD_ROAM, 1);
    const dx = next.x - start.x;
    const dz = next.z - start.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 0.001) {
      expect(dx / distance).toBeCloseTo(Math.sin(next.heading), 2);
      expect(dz / distance).toBeCloseTo(Math.cos(next.heading), 2);
    }
  });

  it('stays inside the coop yard while turning at edges', () => {
    let chicken = createChickenWander(1, COOP_YARD_ROAM);
    for (let step = 0; step < 600; step += 1) {
      chicken = stepChickenWander(chicken, 0.05, COOP_YARD_ROAM, step * 0.1);
      expect(chicken.x).toBeGreaterThanOrEqual(COOP_YARD_ROAM.minX);
      expect(chicken.x).toBeLessThanOrEqual(COOP_YARD_ROAM.maxX);
      expect(chicken.z).toBeGreaterThanOrEqual(COOP_YARD_ROAM.minZ);
      expect(chicken.z).toBeLessThanOrEqual(COOP_YARD_ROAM.maxZ);
    }
  });
});
