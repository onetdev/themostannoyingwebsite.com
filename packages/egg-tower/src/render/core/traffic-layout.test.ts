import { renderConfig } from '#/config';
import {
  CUSTOMER_ROAD,
  getCustomerPavementSpan,
  getCustomerRoadSpan,
} from './road-layout';
import { getCarLaneZ, rerollCarState } from './traffic-layout';

const SPAN = { minX: -17, maxX: 17 };

describe('road traffic layout', () => {
  it('puts eastbound and westbound cars in opposite lanes', () => {
    expect(getCarLaneZ(1)).toBeGreaterThan(CUSTOMER_ROAD.z);
    expect(getCarLaneZ(-1)).toBeLessThan(CUSTOMER_ROAD.z);
  });

  it('spawns cars in both directions with a random delay when rerolled', () => {
    const rerolled = rerollCarState(() => 0.8, SPAN);
    expect(rerolled.direction).toBe(-1);
    expect(rerolled.x).toBe(SPAN.maxX + renderConfig.traffic.edgeOvershoot);
    expect(rerolled.delay).toBeGreaterThan(0);
  });

  it('drives cars across the seed-driven road span (farm width + apron)', () => {
    const span = getCustomerRoadSpan(42);
    const pavement = getCustomerPavementSpan(42);
    expect(span.minX).toBe(pavement.minX);
    expect(span.maxX).toBe(pavement.maxX);
    expect(span.maxX - span.minX).toBeGreaterThanOrEqual(28);
    expect(span.maxX - span.minX).toBeLessThanOrEqual(34);
  });
});
