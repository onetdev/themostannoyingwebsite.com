import { renderConfig } from '#/config';
import {
  CUSTOMER_ROAD,
  getCustomerPavementSpan,
  getCustomerRoadSpan,
} from './road-layout';
import {
  advanceCarX,
  getCarLaneZ,
  getCarOpacity,
  isCarAtExit,
  rerollCarState,
} from './traffic-layout';

const SPAN = { minX: -17, maxX: 17 };

describe('road traffic layout', () => {
  it('puts eastbound and westbound cars in opposite lanes', () => {
    expect(getCarLaneZ(1)).toBeGreaterThan(CUSTOMER_ROAD.z);
    expect(getCarLaneZ(-1)).toBeLessThan(CUSTOMER_ROAD.z);
  });

  it('rerolls cars on the island road edge, invisible at spawn', () => {
    const rerolled = rerollCarState(() => 0.8, SPAN);
    expect(rerolled.direction).toBe(-1);
    // Cars enter from inside the road edge, never beyond the island cliff.
    expect(rerolled.x).toBeLessThan(SPAN.maxX);
    expect(rerolled.x).toBeGreaterThanOrEqual(SPAN.maxX - 1);
    expect(getCarOpacity(rerolled, SPAN)).toBe(0);
    expect(rerolled.delay).toBeGreaterThan(0);
  });

  it('drives cars monotonically across the road and fades out at the far edge', () => {
    const span = { minX: -16, maxX: 16 };
    let car = { ...rerollCarState(() => 0.8, span), delay: 0 };
    expect(car.direction).toBe(-1);

    let previousX = car.x;
    const opacities: number[] = [];
    for (let step = 0; step < 2000 && !isCarAtExit(car, span); step += 1) {
      car = {
        ...car,
        x: advanceCarX({ ...car, dt: 0.05 }),
      };
      expect(car.x).toBeLessThan(previousX);
      // Never drives past the island's outer road edge.
      expect(car.x).toBeGreaterThanOrEqual(span.minX);
      expect(car.x).toBeLessThanOrEqual(span.maxX);
      opacities.push(getCarOpacity(car, span));
      previousX = car.x;
    }

    expect(isCarAtExit(car, span)).toBe(true);
    // Fades in (0 -> 1) and fades out (-> 0) while crossing the road.
    expect(opacities.some((alpha) => alpha > 0 && alpha < 1)).toBe(true);
    expect(Math.max(...opacities)).toBe(1);
    expect(opacities[opacities.length - 1]).toBeLessThan(0.1);
    expect(renderConfig.traffic.edgeInset).toBeGreaterThan(0);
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
