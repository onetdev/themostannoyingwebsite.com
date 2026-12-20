import { getTruckObstacle } from './collision';
import {
  distanceBetween,
  FARM_LAYOUT,
  getPickupTruckPrices,
  PICKUP_TRUCK_ARRIVAL_INTERVAL_MAX,
  PICKUP_TRUCK_ARRIVAL_INTERVAL_MIN,
  PICKUP_TRUCK_ARRIVAL_POINT,
  PICKUP_TRUCK_CAPACITY,
  PICKUP_TRUCK_DEPARTURE_POINT,
  PICKUP_TRUCK_DRIVE_SPEED,
  PICKUP_TRUCK_LOAD_PER_SECOND,
  PICKUP_TRUCK_LOAD_RADIUS,
  PICKUP_TRUCK_MAX_WAIT_SECONDS,
  PICKUP_TRUCK_OFFSCREEN,
  PICKUP_TRUCK_PARK_SECONDS,
  PICKUP_TRUCK_PARKED_FACING,
} from './config';
import { applySaleProceeds, roundCurrency } from './economy';
import { nextRandom } from './rng';
import type { GameState, SimulationEvent, Vec2 } from './types';

function randomBetween(state: GameState, min: number, max: number): number {
  const result = nextRandom(state.rngState);
  state.rngState = result.seed;
  return min + (max - min) * result.value;
}

function scheduleNextArrival(state: GameState): void {
  state.truck.nextArrivalTimer = randomBetween(
    state,
    PICKUP_TRUCK_ARRIVAL_INTERVAL_MIN,
    PICKUP_TRUCK_ARRIVAL_INTERVAL_MAX,
  );
}

function moveToward(
  truck: GameState['truck'],
  target: Vec2,
  dt: number,
  facing: number,
): boolean {
  const deltaX = target.x - truck.x;
  const deltaZ = target.z - truck.z;
  const distance = Math.hypot(deltaX, deltaZ);
  const step = PICKUP_TRUCK_DRIVE_SPEED * dt;
  if (distance <= step || distance < 0.0001) {
    truck.x = target.x;
    truck.z = target.z;
    truck.facing = facing;
    return true;
  }
  truck.x += (deltaX / distance) * step;
  truck.z += (deltaZ / distance) * step;
  truck.facing = facing;
  return false;
}

export function getPickupTruckLoad(state: GameState['truck']): number {
  return state.loadRaw + state.loadCooked;
}

export function getPickupTruckFreeSpace(state: GameState['truck']): number {
  return Math.max(0, PICKUP_TRUCK_CAPACITY - getPickupTruckLoad(state));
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
  truck.phase = 'leaving';
  truck.loadTimer = 0;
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
    PICKUP_TRUCK_LOAD_RADIUS;
  if (!near) {
    truck.loadTimer = 0;
    return;
  }
  const carried = worker.carriedRaw + worker.carriedCooked;
  if (carried <= 0) {
    truck.loadTimer = 0;
    return;
  }
  truck.loadTimer += dt * PICKUP_TRUCK_LOAD_PER_SECOND;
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

/**
 * Drives the off-schedule pickup truck lifecycle: arrives through the gate,
 * parks while the worker loads a bulk egg haul, then leaves once full and
 * pays out at the reduced truck price through the normal loan garnish path.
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
      truck.phase = 'arriving';
      truck.x = PICKUP_TRUCK_OFFSCREEN.x;
      truck.z = PICKUP_TRUCK_OFFSCREEN.z;
      // The truck backs in through the gate so its cab faces the road south.
      truck.facing = PICKUP_TRUCK_PARKED_FACING;
      truck.loadRaw = 0;
      truck.loadCooked = 0;
      truck.loadTimer = 0;
      return;
    }
    case 'arriving': {
      if (
        moveToward(
          truck,
          PICKUP_TRUCK_ARRIVAL_POINT,
          dt,
          PICKUP_TRUCK_PARKED_FACING,
        )
      ) {
        truck.phase = 'parked';
        truck.phaseTimer = PICKUP_TRUCK_PARK_SECONDS;
        events.push({
          type: 'truck-arrived',
          x: truck.x,
          z: truck.z,
        });
      }
      return;
    }
    case 'parked': {
      truck.phaseTimer -= dt;
      if (truck.phaseTimer <= 0) {
        truck.phase = 'loading';
        truck.phaseTimer = 0;
        truck.loadTimer = 0;
      }
      return;
    }
    case 'loading': {
      truck.phaseTimer += dt;
      if (truck.phaseTimer >= PICKUP_TRUCK_MAX_WAIT_SECONDS) {
        departTruck(state, events);
        return;
      }
      loadEggsFromWorker(state, dt, events);
      return;
    }
    case 'leaving': {
      if (
        moveToward(
          truck,
          PICKUP_TRUCK_DEPARTURE_POINT,
          dt,
          PICKUP_TRUCK_PARKED_FACING,
        )
      ) {
        truck.phase = 'away';
        truck.loadRaw = 0;
        truck.loadCooked = 0;
        scheduleNextArrival(state);
        events.push({ type: 'truck-departed', x: truck.x, z: truck.z });
      }
    }
  }
}

export function getTruckInteractionPoint(): Vec2 {
  return { ...PICKUP_TRUCK_ARRIVAL_POINT };
}

/** Solid footprint the worker collides with while the truck is on the farm. */
export function getTruckFootprint(
  truck: GameState['truck'],
): ReturnType<typeof getTruckObstacle> {
  return getTruckObstacle(truck);
}

export function isWorkerNearTruck(state: GameState): boolean {
  if (state.truck.phase !== 'loading') {
    return false;
  }
  return (
    distanceBetween({ x: state.worker.x, z: state.worker.z }, state.truck) <=
    PICKUP_TRUCK_LOAD_RADIUS
  );
}

export function isTruckAtGate(truck: GameState['truck']): boolean {
  if (truck.phase !== 'arriving' && truck.phase !== 'leaving') {
    return true;
  }
  return Math.abs(truck.z - FARM_LAYOUT.gate.z) < 3.4;
}
