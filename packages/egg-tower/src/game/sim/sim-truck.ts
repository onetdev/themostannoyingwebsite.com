import { EGG_TOWER_CONFIG } from '#/config';
import {
  distanceBetween,
  getPickupTruckPrices,
  PICKUP_TRUCK_ARRIVAL_INTERVAL_MAX,
  PICKUP_TRUCK_ARRIVAL_INTERVAL_MIN,
  PICKUP_TRUCK_ARRIVAL_POINT,
  PICKUP_TRUCK_CAPACITY,
  PICKUP_TRUCK_DRIVE_SPEED,
  PICKUP_TRUCK_LOAD_PER_SECOND,
  PICKUP_TRUCK_LOAD_RADIUS,
  PICKUP_TRUCK_MAX_WAIT_SECONDS,
  PICKUP_TRUCK_OFFSCREEN,
  PICKUP_TRUCK_PARK_SECONDS,
  PICKUP_TRUCK_PARKED_FACING,
  TRUCK_BOX_DEPTH,
} from '#/game/config';
import { applySaleProceeds, roundCurrency } from '#/game/economy';
import { nextRandomBetween } from '#/game/rng';
import type { GameState, SimulationEvent, Vec2 } from '#/game/types';
import { moveToward } from './motion';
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
  const lookAhead = TRUCK_BOX_DEPTH / 2 + EGG_TOWER_CONFIG.truck.lookAheadExtra;
  const probeX = truck.x + dirX * lookAhead;
  const probeZ = truck.z + dirZ * lookAhead;
  return Object.values(state.employees).some(
    (employee) => Math.hypot(employee.x - probeX, employee.z - probeZ) < 0.7,
  );
}

function scheduleNextArrival(state: GameState): void {
  state.truck.nextArrivalTimer = nextRandomBetween(
    state,
    PICKUP_TRUCK_ARRIVAL_INTERVAL_MIN,
    PICKUP_TRUCK_ARRIVAL_INTERVAL_MAX,
  );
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
  truck.phase = transitionPickupTruckPhase(truck.phase, 'DEPART');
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
      truck.phase = transitionPickupTruckPhase(
        truck.phase,
        'ARRIVAL_TIMER_ELAPSED',
      );
      truck.x = PICKUP_TRUCK_OFFSCREEN.x;
      truck.z = PICKUP_TRUCK_OFFSCREEN.z;
      // The truck backs in through the gate so its cab faces the road south.
      // Keep any preselected/restored bed load: a loaded truck only resets its
      // bed after a completed departure (`leaving` -> `away`).
      truck.facing = PICKUP_TRUCK_PARKED_FACING;
      truck.loadTimer = 0;
      return;
    }
    case 'arriving': {
      if (truckPathOccupied(state, PICKUP_TRUCK_ARRIVAL_POINT)) {
        return;
      }
      if (
        moveToward(
          truck,
          PICKUP_TRUCK_ARRIVAL_POINT,
          PICKUP_TRUCK_DRIVE_SPEED * dt,
          PICKUP_TRUCK_PARKED_FACING,
        )
      ) {
        truck.phase = transitionPickupTruckPhase(truck.phase, 'ARRIVED');
        truck.phaseTimer = PICKUP_TRUCK_PARK_SECONDS;
        // Every truck visit empties the trash bin.
        emptyTrashBin(state);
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
      if (truck.phaseTimer >= PICKUP_TRUCK_MAX_WAIT_SECONDS) {
        departTruck(state, events);
        return;
      }
      loadEggsFromWorker(state, dt, events);
      return;
    }
    case 'leaving': {
      if (truckPathOccupied(state, PICKUP_TRUCK_OFFSCREEN)) {
        return;
      }
      if (
        moveToward(
          truck,
          PICKUP_TRUCK_OFFSCREEN,
          PICKUP_TRUCK_DRIVE_SPEED * dt,
          PICKUP_TRUCK_PARKED_FACING,
        )
      ) {
        truck.phase = transitionPickupTruckPhase(truck.phase, 'LEFT_FIELD');
        truck.loadRaw = 0;
        truck.loadCooked = 0;
        scheduleNextArrival(state);
        events.push({ type: 'truck-departed', x: truck.x, z: truck.z });
      }
    }
  }
}
