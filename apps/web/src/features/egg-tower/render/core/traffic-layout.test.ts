import {
  CUSTOMER_ROAD,
  getCustomerPavementSpan,
  getCustomerRoadSpan,
} from './road-layout';
import {
  advanceCarX,
  CAR_EDGE_OVERSHOOT,
  getCarLaneZ,
  rerollCarState,
} from './traffic-layout';

const SPAN = { minX: -17, maxX: 17 };

describe('road traffic layout', () => {
  it('puts eastbound and westbound cars in opposite lanes', () => {
    expect(getCarLaneZ(1)).toBeGreaterThan(CUSTOMER_ROAD.z);
    expect(getCarLaneZ(-1)).toBeLessThan(CUSTOMER_ROAD.z);
  });

  it('moves cars in their travel direction and wraps at the road ends', () => {
    const at = (x: number, direction: 1 | -1) =>
      advanceCarX({ x, direction, speed: 3, dt: 1, span: SPAN });
    expect(at(0, 1)).toBe(3);
    expect(at(0, -1)).toBe(-3);
    const eastEdge = SPAN.maxX + CAR_EDGE_OVERSHOOT - 0.1;
    expect(at(eastEdge, 1)).toBe(SPAN.minX - CAR_EDGE_OVERSHOOT);
    const westEdge = SPAN.minX - CAR_EDGE_OVERSHOOT + 0.1;
    expect(at(westEdge, -1)).toBe(SPAN.maxX + CAR_EDGE_OVERSHOOT);
  });

  it('spawns cars in both directions with a random delay when rerolled', () => {
    const rerolled = rerollCarState(() => 0.8, SPAN);
    expect(rerolled.direction).toBe(-1);
    expect(rerolled.x).toBe(SPAN.maxX + CAR_EDGE_OVERSHOOT);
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
