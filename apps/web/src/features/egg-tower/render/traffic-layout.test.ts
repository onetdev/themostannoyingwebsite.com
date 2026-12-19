import { CUSTOMER_ROAD } from './road-layout';
import { advanceCarX, getCarLaneZ, rerollCarState } from './traffic-layout';

describe('road traffic layout', () => {
  it('puts eastbound and westbound cars in opposite lanes', () => {
    expect(getCarLaneZ(1)).toBeGreaterThan(CUSTOMER_ROAD.z);
    expect(getCarLaneZ(-1)).toBeLessThan(CUSTOMER_ROAD.z);
  });

  it('moves cars in their travel direction and wraps at the road ends', () => {
    expect(advanceCarX(0, 1, 3, 1)).toBe(3);
    expect(advanceCarX(0, -1, 3, 1)).toBe(-3);
    expect(advanceCarX(CUSTOMER_ROAD.carSpawnX - 0.1, 1, 3, 1)).toBe(
      -CUSTOMER_ROAD.carSpawnX,
    );
    expect(advanceCarX(-CUSTOMER_ROAD.carSpawnX + 0.1, -1, 3, 1)).toBe(
      CUSTOMER_ROAD.carSpawnX,
    );
  });

  it('spawns cars in both directions with a random delay when rerolled', () => {
    const rerolled = rerollCarState(() => 0.8);
    expect(rerolled.direction).toBe(-1);
    expect(rerolled.x).toBe(CUSTOMER_ROAD.carSpawnX);
    expect(rerolled.delay).toBeGreaterThan(0);
  });
});
