import { trafficConfig } from '#/config';
import { getTruckManeuverRoute } from '#/game/layout/truck-maneuver';
import {
  advanceCarX,
  type CarState,
  getCarLaneZ,
  resolveCarCorridor,
  resolveCarSpeed,
} from './traffic-lanes';
import { getTruckLaneBlocker } from './traffic-truck';

const activeFlags = (cars: readonly { delay: number }[]) =>
  cars.map((car) => car.delay <= 0);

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
        span: { minX: -17, maxX: 18 },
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
