import {
  CUSTOMER_PAVEMENT,
  CUSTOMER_ROAD,
  isOnCustomerRoadCorridor,
  SIDEWALK_FENCE_Z,
} from './road-layout';

describe('customer road layout', () => {
  it('keeps a wide pavement between the fence and the road', () => {
    expect(CUSTOMER_PAVEMENT.startZ).toBe(SIDEWALK_FENCE_Z);
    expect(CUSTOMER_PAVEMENT.endZ - CUSTOMER_PAVEMENT.startZ).toBeGreaterThan(
      2,
    );
    expect(CUSTOMER_PAVEMENT.endZ).toBeLessThanOrEqual(
      CUSTOMER_ROAD.z - CUSTOMER_ROAD.depth / 2 + 0.001,
    );
  });

  it('reserves a clear corridor around the pavement and road for trees', () => {
    expect(isOnCustomerRoadCorridor(CUSTOMER_PAVEMENT.endZ)).toBe(true);
    expect(isOnCustomerRoadCorridor(CUSTOMER_ROAD.z)).toBe(true);
    expect(
      isOnCustomerRoadCorridor(CUSTOMER_ROAD.z + CUSTOMER_ROAD.depth + 0.5),
    ).toBe(false);
    expect(isOnCustomerRoadCorridor(0)).toBe(false);
  });
});
