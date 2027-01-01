import { renderConfig, trafficConfig, truckConfig } from '#/config';
import { getTruckManeuverRoute } from '#/game/layout/truck-maneuver';
import {
  advanceCarX,
  type CarState,
  getCarEdgeProgress,
  getCarGap,
  getCarLaneZ,
  getFollowSpeed,
  getTrafficRoadSpan,
  getTruckLaneBlocker,
  isCarAtExit,
  rerollCarState,
  resolveCarCorridor,
  resolveCarSpeed,
} from './traffic-layout';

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
    expect(getCarEdgeProgress(rerolled, SPAN)).toBe(0);
    expect(rerolled.delay).toBeGreaterThan(0);
  });

  it('drives cars monotonically across the road and scales out at the far edge', () => {
    const span = { minX: -16, maxX: 16 };
    let car = { ...rerollCarState(() => 0.8, span), delay: 0 };
    expect(car.direction).toBe(-1);

    let previousX = car.x;
    const progresses: number[] = [];
    for (let step = 0; step < 2000 && !isCarAtExit(car, span); step += 1) {
      car = {
        ...car,
        x: advanceCarX({ ...car, dt: 0.05 }),
      };
      expect(car.x).toBeLessThan(previousX);
      // Never drives past the island's outer road edge.
      expect(car.x).toBeGreaterThanOrEqual(span.minX);
      expect(car.x).toBeLessThanOrEqual(span.maxX);
      progresses.push(getCarEdgeProgress(car, span));
      previousX = car.x;
    }

    expect(isCarAtExit(car, span)).toBe(true);
    // Scales in (0 -> 1) and back down (-> 0) while crossing the road.
    expect(progresses.some((alpha) => alpha > 0 && alpha < 1)).toBe(true);
    expect(Math.max(...progresses)).toBe(1);
    expect(progresses[progresses.length - 1]).toBeLessThan(0.1);
    expect(renderConfig.traffic.edgeInset).toBeGreaterThan(0);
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

describe('pickup truck lane blocking', () => {
  const overshootTruck = {
    phase: 'arriving' as const,
    x: -2.2,
    z: getCarLaneZ(-1),
    facing: -Math.PI / 2,
    routeLeg: 'overshoot' as const,
  };

  it('blocks both lanes at the overshoot stop within the maneuver radius', () => {
    const west = getTruckLaneBlocker(overshootTruck, -1);
    const east = getTruckLaneBlocker(overshootTruck, 1);
    expect(west).not.toBeNull();
    if (!west) return;
    expect(overshootTruck.x).toBeGreaterThanOrEqual(west.minX);
    expect(overshootTruck.x).toBeLessThanOrEqual(west.maxX);
    // Overshoot stop sits inside the gate maneuver radius: traffic in BOTH
    // directions halts while the truck works the gate.
    expect(east).not.toBeNull();
    // The widened buffer keeps a full car length of daylight to the truck.
    expect(west.maxX - west.minX).toBeGreaterThanOrEqual(
      2 * 1.25 + 2 * trafficConfig.truckBlockerMargin - 1e-6,
    );
  });

  it('sweeps the whole reverse corridor and retreats caught cars eastward', () => {
    const route = getTruckManeuverRoute();
    const reversing = { ...overshootTruck, routeLeg: 'reverse' as const };
    const blocker = getTruckLaneBlocker(reversing, -1, route);
    expect(blocker?.escapeDirection).toBe(1);
    expect(blocker?.maxX ?? 0).toBeGreaterThanOrEqual(route.arrivalPoint.x);

    const cars: CarState[] = [
      {
        x: route.arrivalPoint.x - 0.2,
        direction: -1,
        speed: trafficConfig.speed,
        delay: 0,
        colorIndex: 0,
      },
    ];
    // Signed for `advanceCarX`: a westbound car must move east (+x) to flee.
    expect(resolveCarSpeed(cars, [true], 0, blocker)).toBe(
      -trafficConfig.speed * 1.25,
    );
  });

  it('sweeps the exit turn so cars caught in it clear eastward', () => {
    const route = getTruckManeuverRoute();
    const leaving = {
      ...overshootTruck,
      phase: 'leaving' as const,
      x: 1,
      z: 12.5,
    };
    const blocker = getTruckLaneBlocker(leaving, 1, route);
    expect(blocker?.escapeDirection).toBe(1);
    expect(blocker?.maxX ?? 0).toBeGreaterThanOrEqual(route.exitPoint.x);
  });

  it('blocks only the overlapped lane once the truck is clear of the gate radius', () => {
    // Far west on the road: still in the westbound lane band.
    const farWest = { ...overshootTruck, x: -12 };
    expect(getTruckLaneBlocker(farWest, -1)).not.toBeNull();
    expect(getTruckLaneBlocker(farWest, 1)).toBeNull();
  });

  it('does not block lanes when away or parked in the yard, and blocks both while reversing', () => {
    expect(
      getTruckLaneBlocker({ ...overshootTruck, phase: 'away' }, -1),
    ).toBeNull();
    const parkedInYard = {
      ...overshootTruck,
      phase: 'parked' as const,
      x: 1,
      z: 12.5,
      facing: 0,
    };
    expect(getTruckLaneBlocker(parkedInYard, -1)).toBeNull();
    expect(getTruckLaneBlocker(parkedInYard, 1)).toBeNull();
    const reversing = {
      ...overshootTruck,
      routeLeg: 'reverse' as const,
      facing: -0.8,
    };
    expect(getTruckLaneBlocker(reversing, -1)).not.toBeNull();
    expect(getTruckLaneBlocker(reversing, 1)).not.toBeNull();
  });

  it('eastbound cars also stop west of a gate-paused truck, then both lanes release', () => {
    const dt = 0.05;
    const cars: CarState[] = [
      {
        x: -6,
        direction: 1,
        speed: trafficConfig.speed,
        delay: 0,
        colorIndex: 0,
      },
    ];
    const eastBlocker = getTruckLaneBlocker(overshootTruck, 1);
    expect(eastBlocker).not.toBeNull();
    for (let step = 0; step < 200; step += 1) {
      cars.forEach((car, index) => {
        const speed = resolveCarSpeed(
          cars,
          activeFlags(cars),
          index,
          eastBlocker,
        );
        car.x = advanceCarX({ x: car.x, direction: car.direction, speed, dt });
      });
    }
    const [car] = cars as [CarState];
    // Eastbound car stopped WEST of the truck's blocking interval.
    expect(car.x + trafficConfig.carLength / 2).toBeLessThanOrEqual(
      (eastBlocker?.minX ?? 0) + 1e-6,
    );
    expect(resolveCarSpeed(cars, activeFlags(cars), 0, eastBlocker)).toBe(0);

    // Truck leaves the gate radius: the eastbound lane releases.
    const clearBlocker = getTruckLaneBlocker({ ...overshootTruck, x: -12 }, 1);
    expect(clearBlocker).toBeNull();
  });

  it('backs a whole westbound queue up together when the sweep catches its leader', () => {
    const route = getTruckManeuverRoute();
    const reversing = {
      ...overshootTruck,
      routeLeg: 'reverse' as const,
    };
    const blocker = getTruckLaneBlocker(reversing, -1, route);
    expect(blocker).not.toBeNull();
    const { carLength, speed } = trafficConfig;
    const spacing = carLength + trafficConfig.followMinGap + 1.5;
    // Leader sits inside the reverse sweep; two followers trail it eastward.
    const cars: CarState[] = [0, 1, 2].map((index) => ({
      x: route.arrivalPoint.x - 0.2 + index * spacing,
      direction: -1,
      speed,
      delay: 0,
      colorIndex: 0,
    }));
    const startXs = cars.map((car) => car.x);
    const dt = 0.05;
    for (let step = 0; step < 60; step += 1) {
      const { positions } = resolveCarCorridor({
        cars,
        active: activeFlags(cars),
        direction: -1,
        blocker,
        dt,
      });
      positions.forEach((x, index) => {
        const car = cars[index];
        if (car) car.x = x;
      });
      for (let a = 0; a < cars.length; a += 1) {
        for (let b = a + 1; b < cars.length; b += 1) {
          const gap = Math.abs(
            (cars[a] as CarState).x - (cars[b] as CarState).x,
          );
          expect(gap).toBeGreaterThanOrEqual(
            carLength + trafficConfig.followMinGap - 1e-6,
          );
        }
      }
    }
    // Every car of the queue backed east (increasing X) with its leader.
    cars.forEach((car, index) => {
      expect(car.x).toBeGreaterThan(startXs[index] ?? 0);
    });
  });

  it('cars slow to a stop behind a stationary truck blocker and resume once it clears', () => {
    const { carLength } = trafficConfig;
    const dt = 0.05;
    const cars: CarState[] = [
      {
        x: 4,
        direction: -1,
        speed: trafficConfig.speed,
        delay: 0,
        colorIndex: 0,
      },
      {
        x: 8,
        direction: -1,
        speed: trafficConfig.speed,
        delay: 0,
        colorIndex: 0,
      },
    ];
    const blocker = getTruckLaneBlocker(overshootTruck, -1);
    expect(blocker).not.toBeNull();

    for (let step = 0; step < 200; step += 1) {
      cars.forEach((car, index) => {
        const speed = resolveCarSpeed(cars, activeFlags(cars), index, blocker);
        car.x = advanceCarX({ x: car.x, direction: car.direction, speed, dt });
      });
    }

    // Both cars came to a stop on the east side of the truck footprint.
    const [front, rear] = cars as [CarState, CarState];
    expect(blocker && front.x - carLength / 2).toBeGreaterThanOrEqual(
      (blocker?.maxX ?? 0) - 1e-6,
    );
    // Westbound: follower (rear) has larger X than leader (front).
    expect(rear.x - front.x).toBeGreaterThanOrEqual(carLength);
    expect(resolveCarSpeed(cars, activeFlags(cars), 0, blocker)).toBe(0);
    const stoppedX = front.x;

    // Truck reverses in (no longer blocking): the front car drives past it.
    for (let step = 0; step < 120; step += 1) {
      cars.forEach((car, index) => {
        const speed = resolveCarSpeed(cars, activeFlags(cars), index, null);
        car.x = advanceCarX({ x: car.x, direction: car.direction, speed, dt });
      });
    }
    expect(front.x).toBeLessThan((blocker?.minX ?? -2) - 2);
    expect(front.x).toBeLessThan(stoppedX);
  });
});
