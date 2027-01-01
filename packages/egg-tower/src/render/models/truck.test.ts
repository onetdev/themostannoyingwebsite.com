import { truckConfig } from '#/config';
import { createInitialState, getPickupTruckLoad } from '#/game';
import {
  PICKUP_TRUCK_ARRIVAL_POINT,
  PICKUP_TRUCK_GATE_Z,
  PICKUP_TRUCK_PARKED_FACING,
} from '#/game/progression';
import { createFarmWorld } from '#/render/core/world';
import { createTruckView, getGateOpenAmount, syncTruck } from './truck';

function truckState(
  patch: Partial<ReturnType<typeof createInitialState>['truck']>,
) {
  const base = createInitialState();
  return {
    ...base,
    truck: { ...base.truck, ...patch },
  };
}

describe('pickup truck view', () => {
  it('is hidden while away and shows while parked at the gate', () => {
    const world = createFarmWorld(null);
    const view = createTruckView(world);
    const away = truckState({ phase: 'away' });
    syncTruck(view, away);
    expect(view.root.visible).toBe(false);

    const parked = truckState({
      phase: 'loading',
      x: PICKUP_TRUCK_ARRIVAL_POINT.x,
      z: PICKUP_TRUCK_ARRIVAL_POINT.z,
      facing: PICKUP_TRUCK_PARKED_FACING,
      loadRaw: 10,
      loadCooked: 2,
    });
    syncTruck(view, parked);
    expect(view.root.visible).toBe(true);
    expect(view.root.position.x).toBeCloseTo(PICKUP_TRUCK_ARRIVAL_POINT.x, 4);
    // Parked truck faces the road (+Z) so the cab is beside the gate.
    expect(view.root.rotation.y).toBeCloseTo(PICKUP_TRUCK_PARKED_FACING, 4);
    const visibleEggs = view.loadStack.items.filter((item) => item.visible);
    expect(visibleEggs.length).toBeGreaterThan(0);
    expect(getPickupTruckLoad(parked.truck)).toBe(12);
    world.dispose();
  });

  it('rotates the model to the simulated cab heading', () => {
    const world = createFarmWorld(null);
    const view = createTruckView(world);
    syncTruck(
      view,
      truckState({
        phase: 'arriving',
        routeLeg: 'reverse',
        facing: -0.8,
      }),
    );
    expect(view.root.rotation.y).toBeCloseTo(-0.8, 4);
    world.dispose();
  });

  it('opens the gate while the truck passes through and closes it when away', () => {
    expect(getGateOpenAmount(truckState({ phase: 'away' }))).toBe(0);
    expect(getGateOpenAmount(truckState({ phase: 'parked', z: 4.7 }))).toBe(1);
    expect(
      getGateOpenAmount(
        truckState({
          phase: 'arriving',
          x: PICKUP_TRUCK_ARRIVAL_POINT.x,
          z: PICKUP_TRUCK_GATE_Z,
        }),
      ),
    ).toBe(1);
    // Within the widened open radius the gate is fully open...
    expect(
      getGateOpenAmount(
        truckState({
          phase: 'arriving',
          x: PICKUP_TRUCK_ARRIVAL_POINT.x - truckConfig.gateOpenDistance + 0.2,
          z: PICKUP_TRUCK_GATE_Z,
        }),
      ),
    ).toBe(1);
    // ...but still eases shut during the long approach from the east.
    const far = getGateOpenAmount(
      truckState({ phase: 'arriving', z: PICKUP_TRUCK_GATE_Z + 8 }),
    );
    expect(far).toBeLessThan(0.1);
    // Stopped past the gate on the main road (west of the gate): the gate is
    // already mostly open for the upcoming reverse-in.
    const overshot = getGateOpenAmount(
      truckState({
        phase: 'arriving',
        routeLeg: 'overshoot',
        x: -2.2,
        z: 15.5,
      }),
    );
    expect(overshot).toBeGreaterThan(0.7);
  });

  it('drains the departure bar beneath the load bar and turns red in the final quarter', () => {
    const world = createFarmWorld(null);
    const view = createTruckView(world);
    const base = {
      phase: 'loading' as const,
      x: PICKUP_TRUCK_ARRIVAL_POINT.x,
      z: PICKUP_TRUCK_ARRIVAL_POINT.z,
    };

    syncTruck(view, truckState({ ...base, phaseTimer: 0 }));
    expect(view.departure.group.visible).toBe(true);
    expect(view.departure.group.position.y).toBeLessThan(
      view.progress.group.position.y,
    );
    expect(view.departure.fill.scale.x).toBeCloseTo(1.05);

    syncTruck(
      view,
      truckState({
        ...base,
        phaseTimer: truckConfig.maxWaitSeconds * 0.5,
      }),
    );
    const midMaterial = view.departure.fill.material;
    expect(Array.isArray(midMaterial) ? '' : midMaterial.name).toBe(
      'bar-amber',
    );

    syncTruck(
      view,
      truckState({
        ...base,
        phaseTimer: truckConfig.maxWaitSeconds * 0.8,
      }),
    );
    const lateMaterial = view.departure.fill.material;
    expect(Array.isArray(lateMaterial) ? '' : lateMaterial.name).toBe(
      'bar-red',
    );

    syncTruck(view, truckState({ phase: 'away' }));
    expect(view.root.visible).toBe(false);
    world.dispose();
  });

  it('scales in rather than fading and lights its lamps at night', () => {
    const world = createFarmWorld(null);
    const view = createTruckView(world);
    const parked = truckState({
      phase: 'loading',
      x: PICKUP_TRUCK_ARRIVAL_POINT.x,
      z: PICKUP_TRUCK_ARRIVAL_POINT.z,
      facing: PICKUP_TRUCK_PARKED_FACING,
    });

    // Parked at night: lights stay off (dark truck).
    syncTruck(view, parked, 0);
    expect(view.root.scale.x).toBe(1);
    expect(view.lights.glowGroup.visible).toBe(false);
    expect(view.lights.pool.visible).toBe(false);
    expect(view.lights.tailPool.visible).toBe(false);
    expect(view.lights.lamps[0]?.mesh.material).toBe(
      world.materials.headlightOff,
    );
    syncTruck(view, parked, 1);
    expect(view.lights.glowGroup.visible).toBe(false);
    expect(view.lights.pool.visible).toBe(false);
    expect(view.lights.lamps[0]?.mesh.material).toBe(
      world.materials.headlightOff,
    );

    // Moving (arriving/leaving) at night: lamps lit and pools shown.
    const moving = truckState({
      phase: 'arriving',
      routeLeg: 'approach',
      x: PICKUP_TRUCK_ARRIVAL_POINT.x,
      z: PICKUP_TRUCK_ARRIVAL_POINT.z,
    });
    syncTruck(view, moving, 1);
    expect(view.lights.glowGroup.visible).toBe(true);
    expect(view.lights.pool.visible).toBe(true);
    expect(view.lights.tailPool.visible).toBe(true);
    expect(view.lights.lamps[0]?.mesh.material).toBe(view.lightRig.headLit);
    expect(view.lightRig.beam.opacity).toBeGreaterThan(0);
    world.dispose();
  });

  it('scales the truck in from zero at the road edge instead of fading opacity', () => {
    const world = createFarmWorld(null);
    const view = createTruckView(world);
    const routeEdge = truckState({ phase: 'arriving', routeLeg: 'approach' });
    // Far past the entry edge: the scale ramp is at zero and the truck hides.
    syncTruck(view, { ...routeEdge, truck: { ...routeEdge.truck, x: 1e6 } });
    expect(view.root.visible).toBe(false);
    expect(view.root.scale.x).toBe(0);
    world.dispose();
  });
});
