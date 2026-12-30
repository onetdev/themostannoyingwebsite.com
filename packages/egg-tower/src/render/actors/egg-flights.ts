import * as THREE from 'three';
import type { EggTransferEvent, SimulationEvent } from '#/game';
import type { FarmWorld } from '#/render/core/world';

export type StackKey =
  'worker' | 'kitchenRaw' | 'kitchenCooked' | 'standRaw' | 'standCooked';

interface Flight {
  mesh: THREE.Mesh;
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
  start: number;
  duration: number;
  amount: number;
  targetKey: StackKey | null;
  active: boolean;
}

export interface EggFlights {
  flights: Flight[];
  pending: Map<StackKey, number>;
  rawProgram: THREE.Material;
  cookedProgram: THREE.Material;
}

const FLIGHT_POOL_SIZE = 36;
const FLIGHT_DURATION = 0.42;
const MAX_FLIGHTS_PER_EVENT = 5;
const ARC_HEIGHT = 1.1;
const START_Y = 0.32;
const END_Y = 0.45;

function targetStackKey(event: EggTransferEvent): StackKey | null {
  switch (event.toTarget) {
    case 'worker':
      return 'worker';
    case 'kitchen':
      return event.cooked ? 'kitchenCooked' : 'kitchenRaw';
    case 'cold-cellar':
      return 'kitchenCooked';
    case 'stand':
      return event.cooked ? 'standCooked' : 'standRaw';
    default:
      return null;
  }
}

export function createEggFlights(world: FarmWorld): EggFlights {
  const { scene, geometries, materials } = world;
  const flights: Flight[] = [];
  for (let index = 0; index < FLIGHT_POOL_SIZE; index += 1) {
    const mesh = new THREE.Mesh(geometries.sphere, materials.egg);
    mesh.scale.set(0.28, 0.38, 0.28);
    mesh.visible = false;
    mesh.castShadow = true;
    scene.add(mesh);
    flights.push({
      mesh,
      from: { x: 0, y: 0, z: 0 },
      to: { x: 0, y: 0, z: 0 },
      start: 0,
      duration: FLIGHT_DURATION,
      amount: 1,
      targetKey: null,
      active: false,
    });
  }
  return {
    flights,
    pending: new Map(),
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
  };
}

function nextFreeFlight(state: EggFlights): Flight | null {
  return state.flights.find((flight) => !flight.active) ?? null;
}

function addPending(state: EggFlights, key: StackKey, amount: number): void {
  state.pending.set(key, (state.pending.get(key) ?? 0) + amount);
}

function spawnFlights(
  state: EggFlights,
  event: EggTransferEvent,
  elapsed: number,
): void {
  const targetKey = targetStackKey(event);
  const flightCount = Math.min(
    Math.max(1, Math.floor(event.count)),
    MAX_FLIGHTS_PER_EVENT,
  );
  const base = Math.floor(event.count / flightCount);
  let remainder = event.count % flightCount;

  for (let index = 0; index < flightCount; index += 1) {
    const flight = nextFreeFlight(state);
    if (!flight) {
      return;
    }
    const amount = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) {
      remainder -= 1;
    }
    flight.from = { x: event.from.x, y: START_Y, z: event.from.z };
    flight.to = { x: event.to.x, y: END_Y, z: event.to.z };
    flight.start = elapsed - index * 0.06;
    flight.duration = FLIGHT_DURATION;
    flight.amount = amount;
    flight.targetKey = targetKey;
    flight.active = true;
    flight.mesh.material = event.cooked
      ? state.cookedProgram
      : state.rawProgram;
    flight.mesh.visible = true;
    if (targetKey) {
      addPending(state, targetKey, amount);
    }
  }
}

function updateFlight(
  state: EggFlights,
  flight: Flight,
  elapsed: number,
): void {
  const t = Math.min(
    Math.max((elapsed - flight.start) / flight.duration, 0),
    1,
  );
  const x = flight.from.x + (flight.to.x - flight.from.x) * t;
  const z = flight.from.z + (flight.to.z - flight.from.z) * t;
  const baseY = flight.from.y + (flight.to.y - flight.from.y) * t;
  const y = baseY + Math.sin(Math.PI * t) * ARC_HEIGHT;
  flight.mesh.position.set(x, y, z);
  flight.mesh.rotation.y = t * Math.PI * 4;

  if (t >= 1) {
    flight.active = false;
    flight.mesh.visible = false;
    if (flight.targetKey) {
      const remaining =
        (state.pending.get(flight.targetKey) ?? 0) - flight.amount;
      if (remaining > 1e-6) {
        state.pending.set(flight.targetKey, remaining);
      } else {
        state.pending.delete(flight.targetKey);
      }
    }
  }
}

export function pendingEggs(state: EggFlights, key: StackKey): number {
  return state.pending.get(key) ?? 0;
}

export function processEggTransfers(
  state: EggFlights,
  events: readonly SimulationEvent[],
  elapsed: number,
): void {
  for (const event of events) {
    if (event.type === 'egg-transfer') {
      spawnFlights(state, event, elapsed);
    }
  }
  for (const flight of state.flights) {
    if (flight.active) {
      updateFlight(state, flight, elapsed);
    }
  }
}
