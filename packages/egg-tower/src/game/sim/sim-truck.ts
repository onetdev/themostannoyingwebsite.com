import { truckConfig } from '#/config';
import { distanceBetween, getPickupTruckPrices } from '#/game/derived-stats';
import { applySaleProceeds, roundCurrency } from '#/game/economy';
import { TRUCK_BOX_DEPTH } from '#/game/layout/positions';
import {
  getTruckManeuverRoute,
  sampleTruckPolyline,
  type TruckManeuverRoute,
} from '#/game/layout/truck-maneuver';
import {
  PICKUP_TRUCK_ARRIVAL_POINT,
  PICKUP_TRUCK_PARKED_FACING,
} from '#/game/progression';
import { nextRandomBetween } from '#/game/rng';
import { isTruckBlockedByTraffic } from '#/game/sim/traffic-truck';
import type { GameState, SimulationEvent, Vec2 } from '#/game/types';
import { getMoveTowardPose } from './motion';
import { emptyTrashBin } from './sim-rot';
import { transitionPickupTruckPhase } from './state-machine/truck-phase';

/**
 * True while a hired employee is standing directly ahead of the moving truck.
 * The truck yields (pauses) rather than driving through them. The player is
 * not a yield trigger: the worker's collider resolution pushes them out of the
 * truck box (and the worker is the loader beside the truck), so yielding to the
 * player would deadlock the departure.
 */
function truckPathOccupied(state: GameState, target: Vec2): boolean {
  const truck = state.truck;
  const toTargetX = target.x - truck.x;
  const toTargetZ = target.z - truck.z;
  const length = Math.hypot(toTargetX, toTargetZ);
  if (length < 0.001) {
    return false;
  }
  const dirX = toTargetX / length;
  const dirZ = toTargetZ / length;
  // Look one truck-length ahead of the front edge along the travel direction.
  const lookAhead = TRUCK_BOX_DEPTH / 2 + truckConfig.lookAheadExtra;
  const probeX = truck.x + dirX * lookAhead;
  const probeZ = truck.z + dirZ * lookAhead;
  return Object.values(state.employees).some(
    (employee) => Math.hypot(employee.x - probeX, employee.z - probeZ) < 0.7,
  );
}

function scheduleNextArrival(state: GameState): void {
  state.truck.nextArrivalTimer = nextRandomBetween(
    state,
    truckConfig.arrivalIntervalMin,
    truckConfig.arrivalIntervalMax,
  );
}

export function getPickupTruckLoad(state: GameState['truck']): number {
  return state.loadRaw + state.loadCooked;
}

export function getPickupTruckFreeSpace(state: GameState['truck']): number {
  return Math.max(0, truckConfig.capacity - getPickupTruckLoad(state));
}

function departTruck(state: GameState, events: SimulationEvent[]): void {
  const truck = state.truck;
  const count = getPickupTruckLoad(truck);
  if (count > 0) {
    const prices = getPickupTruckPrices(state.upgrades);
    const gross = roundCurrency(
      truck.loadRaw * prices.raw + truck.loadCooked * prices.cooked,
    );
    const proceeds = applySaleProceeds(state, gross);
    state.stats.eggsSold += count;
    state.stats.eggsShipped += count;
    state.stats.truckTrips += 1;
    events.push({
      type: 'truck-sold',
      count,
      gross: proceeds.gross,
      wallet: proceeds.wallet,
      garnish: proceeds.garnish,
      x: truck.x,
      z: truck.z,
    });
  }
  truck.phase = transitionPickupTruckPhase(truck.phase, 'DEPART');
  truck.loadTimer = 0;
  truck.routeLeg = 'exit';
  truck.routeDistance = 0;
}

function loadEggsFromWorker(
  state: GameState,
  dt: number,
  events: SimulationEvent[],
): void {
  const truck = state.truck;
  const worker = state.worker;
  const free = getPickupTruckFreeSpace(truck);
  if (free <= 0) {
    departTruck(state, events);
    return;
  }
  const near =
    distanceBetween({ x: worker.x, z: worker.z }, truck) <=
    truckConfig.loadRadius;
  if (!near) {
    truck.loadTimer = 0;
    return;
  }
  const carried = worker.carriedRaw + worker.carriedCooked;
  if (carried <= 0) {
    truck.loadTimer = 0;
    return;
  }
  truck.loadTimer += dt * truckConfig.loadPerSecond;
  const moves = Math.floor(truck.loadTimer);
  if (moves <= 0) {
    return;
  }
  truck.loadTimer -= moves;
  let remaining = Math.min(moves, free, carried);
  if (remaining <= 0) {
    return;
  }
  // Load cooked eggs first so fresh raw eggs can still feed customers.
  const cooked = Math.min(Math.floor(worker.carriedCooked), remaining);
  if (cooked > 0) {
    worker.carriedCooked -= cooked;
    truck.loadCooked += cooked;
    remaining -= cooked;
    events.push({
      type: 'egg-transfer',
      from: { x: worker.x, z: worker.z },
      to: { x: truck.x, z: truck.z },
      toTarget: 'truck',
      count: cooked,
      cooked: true,
      product: 'cookedEgg',
    });
  }
  const raw = Math.min(Math.floor(worker.carriedRaw), remaining);
  if (raw > 0) {
    worker.carriedRaw -= raw;
    truck.loadRaw += raw;
    events.push({
      type: 'egg-transfer',
      from: { x: worker.x, z: worker.z },
      to: { x: truck.x, z: truck.z },
      toTarget: 'truck',
      count: raw,
      cooked: false,
      product: 'rawEgg',
    });
  }
  if (getPickupTruckFreeSpace(truck) <= 0) {
    departTruck(state, events);
  }
}

function headingTarget(truck: GameState['truck'], sign: 1 | -1): Vec2 {
  const distance = TRUCK_BOX_DEPTH * sign;
  return {
    x: truck.x + Math.sin(truck.facing) * distance,
    z: truck.z + Math.cos(truck.facing) * distance,
  };
}

function completeArrival(state: GameState, events: SimulationEvent[]): void {
  const truck = state.truck;
  truck.x = PICKUP_TRUCK_ARRIVAL_POINT.x;
  truck.z = PICKUP_TRUCK_ARRIVAL_POINT.z;
  truck.facing = PICKUP_TRUCK_PARKED_FACING;
  truck.phase = transitionPickupTruckPhase(truck.phase, 'ARRIVED');
  truck.phaseTimer = truckConfig.parkSeconds;
  // Every truck visit empties the trash bin.
  emptyTrashBin(state);
  events.push({
    type: 'truck-arrived',
    x: truck.x,
    z: truck.z,
  });
}

/** Steps 1-2: drive west along the main road and stop past the gate. */
function updateApproachAndOvershoot(
  state: GameState,
  dt: number,
  route: TruckManeuverRoute,
): void {
  const truck = state.truck;
  if (truck.routeLeg === 'overshoot') {
    truck.phaseTimer -= dt;
    truck.facing = route.approachFacing;
    if (truck.phaseTimer <= 0) {
      truck.routeLeg = 'reverse';
      truck.routeDistance = 0;
      truck.phaseTimer = 0;
    }
    return;
  }
  if (truckPathOccupied(state, route.stopPoint)) {
    return;
  }
  const remaining = distanceBetween(truck, route.stopPoint);
  const slowdownRatio = Math.min(
    1,
    Math.max(0, remaining / truckConfig.approachSlowdownDistance),
  );
  const speedFactor =
    truckConfig.approachMinSpeedFactor +
    (1 - truckConfig.approachMinSpeedFactor) * slowdownRatio;
  const speed = truckConfig.driveSpeed * speedFactor;
  const nextPose = getMoveTowardPose(truck, route.stopPoint, speed * dt);
  // Cars share the truck's simulation world: never advance into their box.
  if (isTruckBlockedByTraffic(nextPose, state.traffic.cars)) {
    return;
  }
  Object.assign(truck, nextPose);
  if (nextPose.arrived) {
    truck.facing = route.approachFacing;
    truck.routeLeg = 'overshoot';
    truck.phaseTimer = truckConfig.overshootPauseSeconds;
  }
}

/** Step 3: back through the gate, rotating so the cab ends facing the road. */
function updateReverseLeg(
  state: GameState,
  dt: number,
  route: TruckManeuverRoute,
  events: SimulationEvent[],
): void {
  const truck = state.truck;
  const polyline = route.reversePolyline;
  // While backing in, check the corridor directly behind the rear bumper.
  if (truckPathOccupied(state, headingTarget(truck, -1))) {
    return;
  }
  const nextDistance = Math.min(
    polyline.totalLength,
    truck.routeDistance + truckConfig.reverseSpeed * dt,
  );
  const sample = sampleTruckPolyline(polyline, nextDistance);
  const nextPose = {
    ...sample.point,
    routeDistance: nextDistance,
    facing: Math.atan2(-sample.tangent.x, -sample.tangent.z),
  };
  if (isTruckBlockedByTraffic(nextPose, state.traffic.cars)) {
    return;
  }
  Object.assign(truck, nextPose);
  if (truck.routeDistance >= polyline.totalLength - 1e-6) {
    completeArrival(state, events);
  }
}

/** Step 4: exit forward through the gate, turn left east and drive clear. */
function updateExitLeg(
  state: GameState,
  dt: number,
  route: TruckManeuverRoute,
  events: SimulationEvent[],
): void {
  const truck = state.truck;
  if (truck.routeLeg !== 'exit') {
    truck.routeLeg = 'exit';
    truck.routeDistance = 0;
  }
  const polyline = route.exitPolyline;
  if (truckPathOccupied(state, headingTarget(truck, 1))) {
    return;
  }
  const nextDistance = Math.min(
    polyline.totalLength,
    truck.routeDistance + truckConfig.driveSpeed * dt,
  );
  const sample = sampleTruckPolyline(polyline, nextDistance);
  const nextPose = {
    ...sample.point,
    routeDistance: nextDistance,
    facing: Math.atan2(sample.tangent.x, sample.tangent.z),
  };
  if (isTruckBlockedByTraffic(nextPose, state.traffic.cars)) {
    return;
  }
  Object.assign(truck, nextPose);
  if (truck.routeDistance >= polyline.totalLength - 1e-6) {
    truck.phase = transitionPickupTruckPhase(truck.phase, 'LEFT_FIELD');
    truck.loadRaw = 0;
    truck.loadCooked = 0;
    scheduleNextArrival(state);
    events.push({ type: 'truck-departed', x: truck.x, z: truck.z });
  }
}

/**
 * Drives the off-schedule pickup truck lifecycle: approaches westbound on the
 * main road, stops past the gate, reverses in facing the road, parks while the
 * worker loads a bulk egg haul, then exits turning left east and pays out at
 * the reduced truck price through the normal loan garnish path.
 */
export function updateTruck(
  state: GameState,
  dt: number,
  events: SimulationEvent[],
): void {
  const truck = state.truck;
  switch (truck.phase) {
    case 'away': {
      truck.nextArrivalTimer -= dt;
      if (truck.nextArrivalTimer > 0) {
        return;
      }
      const route = getTruckManeuverRoute(state.islandSeed);
      // Do not spawn on top of an ambient car already near the road edge:
      // keep waiting away (and invisible) until the approach slot clears.
      if (
        isTruckBlockedByTraffic(
          {
            x: route.approachStart.x,
            z: route.approachStart.z,
            facing: route.approachFacing,
          },
          state.traffic.cars,
        )
      ) {
        return;
      }
      truck.phase = transitionPickupTruckPhase(
        truck.phase,
        'ARRIVAL_TIMER_ELAPSED',
      );
      truck.x = route.approachStart.x;
      truck.z = route.approachStart.z;
      // Starts heading west along the main road; reverses in later so its cab
      // ends facing the road. Bed load is only reset after `leaving` -> `away`.
      truck.facing = route.approachFacing;
      truck.routeLeg = 'approach';
      truck.routeDistance = 0;
      truck.loadTimer = 0;
      return;
    }
    case 'arriving': {
      const route = getTruckManeuverRoute(state.islandSeed);
      if (truck.routeLeg !== 'reverse') {
        updateApproachAndOvershoot(state, dt, route);
        return;
      }
      updateReverseLeg(state, dt, route, events);
      return;
    }
    case 'parked': {
      truck.phaseTimer -= dt;
      if (truck.phaseTimer <= 0) {
        truck.phase = transitionPickupTruckPhase(
          truck.phase,
          'PARK_TIMER_ELAPSED',
        );
        truck.phaseTimer = 0;
        truck.loadTimer = 0;
      }
      return;
    }
    case 'loading': {
      truck.phaseTimer += dt;
      if (truck.phaseTimer >= truckConfig.maxWaitSeconds) {
        departTruck(state, events);
        return;
      }
      loadEggsFromWorker(state, dt, events);
      return;
    }
    case 'leaving': {
      updateExitLeg(state, dt, getTruckManeuverRoute(state.islandSeed), events);
    }
  }
}
