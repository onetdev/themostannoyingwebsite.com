import { trafficConfig, truckConfig } from '#/config';
import {
  advanceCarX,
  type CarState,
  getCarGap,
  getCarLaneZ,
  getFollowSpeed,
  getTrafficRoadSpan,
  isCarAtExit,
  rerollCarState,
  resolveCarSpeed,
} from './traffic-lanes';

const SPAN = { minX: -17, maxX: 17 };

const activeFlags = (cars: readonly { delay: number }[]) =>
  cars.map((car) => car.delay <= 0);

describe('road traffic layout', () => {
  it('physically separates eastbound and westbound cars', () => {
    const east = getCarLaneZ(1);
    const west = getCarLaneZ(-1);
    expect(east).toBeGreaterThan(west);
    expect(east - west).toBeGreaterThanOrEqual(trafficConfig.carWidth);
  });

  it('rerolls cars on the island road edge, invisible at spawn', () => {
    const rerolled = rerollCarState(() => 0.8, SPAN);
    expect(rerolled.direction).toBe(-1);
    // Cars enter from inside the road edge, never beyond the island cliff.
    expect(rerolled.x).toBeLessThan(SPAN.maxX);
    expect(rerolled.x).toBeGreaterThanOrEqual(SPAN.maxX - 1);
    expect(rerolled.delay).toBeGreaterThan(0);
  });

  it('drives cars monotonically across the road to the far exit', () => {
    const span = { minX: -16, maxX: 16 };
    let car = { ...rerollCarState(() => 0.8, span), delay: 0 };
    expect(car.direction).toBe(-1);

    let previousX = car.x;
    for (let step = 0; step < 2000 && !isCarAtExit(car, span); step += 1) {
      car = {
        ...car,
        x: advanceCarX({ ...car, dt: 0.05 }),
      };
      expect(car.x).toBeLessThan(previousX);
      // Never drives past the island's outer road edge.
      expect(car.x).toBeGreaterThanOrEqual(span.minX);
      expect(car.x).toBeLessThanOrEqual(span.maxX);
      previousX = car.x;
    }

    expect(isCarAtExit(car, span)).toBe(true);
    expect(trafficConfig.edgeInset).toBeGreaterThan(0);
  });

  it('spans the seed-driven road (farm width + road apron)', () => {
    const span = getTrafficRoadSpan(42);
    expect(span.maxX - span.minX).toBeGreaterThanOrEqual(28);
    expect(span.maxX - span.minX).toBeLessThanOrEqual(36);
  });

  it('gives every rerolled car one fixed free-flow speed shared with the truck', () => {
    for (const roll of [0.1, 0.4, 0.7, 0.95]) {
      expect(rerollCarState(() => roll, SPAN).speed).toBe(trafficConfig.speed);
    }
    // Pickup truck cruises, exits and reverses at the ambient car speed.
    expect(truckConfig.driveSpeed).toBe(trafficConfig.speed);
    expect(truckConfig.reverseSpeed).toBe(trafficConfig.speed);
  });

  it('maps follower gaps to full stop, eased cruise and free flow', () => {
    const { followMinGap, followComfortGap, speed } = trafficConfig;
    expect(getFollowSpeed(followMinGap - 0.5)).toBe(0);
    expect(getFollowSpeed(followMinGap)).toBe(0);
    expect(getFollowSpeed(followComfortGap)).toBe(speed);
    expect(getFollowSpeed(followComfortGap + 10)).toBe(speed);
    const mid = (followMinGap + followComfortGap) / 2;
    expect(getFollowSpeed(mid)).toBeGreaterThan(0);
    expect(getFollowSpeed(mid)).toBeLessThan(speed);
    // Monotonic: closer leaders always mean slower following.
    expect(getFollowSpeed(mid - 0.2)).toBeLessThan(getFollowSpeed(mid + 0.2));
  });

  it('slows and stops behind a same-lane leader while ignoring other lanes and delayed cars', () => {
    const self = { x: 0, direction: 1 as const, delay: 0 };
    const cars: CarState[] = [
      { ...self, speed: trafficConfig.speed, colorIndex: 0 },
      {
        x: trafficConfig.carLength + trafficConfig.followMinGap,
        direction: 1,
        speed: trafficConfig.speed,
        delay: 0,
        colorIndex: 0,
      },
      {
        x: 0.5,
        direction: -1,
        speed: trafficConfig.speed,
        delay: 0,
        colorIndex: 0,
      },
      {
        x: 0.6,
        direction: 1,
        speed: trafficConfig.speed,
        delay: 2,
        colorIndex: 0,
      },
    ];
    expect(getCarGap(cars[1]?.x ?? 0, self.x, 1)).toBeCloseTo(
      trafficConfig.followMinGap,
      6,
    );
    expect(resolveCarSpeed(cars, activeFlags(cars), 0)).toBe(0);

    // Move the leader comfortably far ahead: follower reaches free-flow speed
    // even with the opposite-lane and delayed cars sitting beside it.
    cars[1] = {
      ...(cars[1] as CarState),
      x: trafficConfig.carLength + trafficConfig.followComfortGap + 1,
    };
    expect(resolveCarSpeed(cars, activeFlags(cars), 0)).toBe(
      trafficConfig.speed,
    );
  });

  it('never overlaps when a chain queues behind a stationary obstacle', () => {
    const { carLength, speed } = trafficConfig;
    const cars: CarState[] = [0, 1, 2, 3, 4].map((index) => ({
      x: -index * (carLength + 2.5),
      direction: 1,
      speed,
      delay: 0,
      colorIndex: 0,
    }));
    const blocker = { minX: 10, maxX: 12 };
    const dt = 0.05;
    for (let step = 0; step < 600; step += 1) {
      const speeds = cars.map((_, i) =>
        resolveCarSpeed(cars, activeFlags(cars), i, blocker),
      );
      speeds.forEach((effective, i) => {
        const car = cars[i] as CarState;
        car.x = advanceCarX({
          x: car.x,
          direction: car.direction,
          speed: effective,
          dt,
        });
      });
      for (let a = 0; a < cars.length; a += 1) {
        for (let b = a + 1; b < cars.length; b += 1) {
          const gap = Math.abs(
            (cars[a] as CarState).x - (cars[b] as CarState).x,
          );
          expect(gap).toBeGreaterThanOrEqual(carLength - 1e-6);
        }
      }
    }
    cars.forEach((_, i) => {
      expect(resolveCarSpeed(cars, activeFlags(cars), i, blocker)).toBe(0);
    });
    expect(cars[4]?.x ?? 0).toBeLessThan(cars[0]?.x ?? 0);
  });
});
