import { getTrafficRoadSpan } from '#/game/sim/traffic-lanes';
import {
  CUSTOMER_PAVEMENT,
  CUSTOMER_ROAD,
  getCustomerPavementSpan,
  SIDEWALK_FENCE_Z,
} from './road-layout';

describe('customer road layout', () => {
  it('keeps a one-tile pavement between the fence and the road', () => {
    expect(CUSTOMER_PAVEMENT.startZ).toBe(SIDEWALK_FENCE_Z);
    expect(CUSTOMER_PAVEMENT.endZ - CUSTOMER_PAVEMENT.startZ).toBe(1);
    expect(CUSTOMER_PAVEMENT.endZ).toBeLessThanOrEqual(
      CUSTOMER_ROAD.z - CUSTOMER_ROAD.depth / 2 + 0.001,
    );
  });

  it('spans the road and pavement across farm width plus the road-row apron', () => {
    const road = getTrafficRoadSpan(0);
    const pavement = getCustomerPavementSpan(0);
    // Farm is 28 wide; road apron can add at most 3 cells per side.
    expect(road.maxX - road.minX).toBeGreaterThanOrEqual(28);
    expect(road.maxX - road.minX).toBeLessThanOrEqual(34);
    expect(pavement.minX).toBe(road.minX);
    expect(pavement.maxX).toBe(road.maxX);
  });
});
