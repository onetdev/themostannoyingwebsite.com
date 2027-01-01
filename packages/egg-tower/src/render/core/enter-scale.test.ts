import { customersConfig, renderConfig, trafficConfig } from '#/config';
import { getCustomerTravelPoints, getQueueSlot } from '#/game/layout/positions';
import {
  getCarEdgeProgress,
  getCustomerEnterProgress,
  getEnterScale,
  getTruckManeuverEdgeProgress,
} from './enter-scale';

describe('actor enter/exit scale', () => {
  it('scales customers in from spawn and out at the exit on the pavement', () => {
    const seed = 0x5eed1234;
    const { spawn, exit } = getCustomerTravelPoints(seed);

    // Standing right at spawn: scale 0, then grows to full size on entry.
    expect(getCustomerEnterProgress({ ...spawn, phase: 'walking' }, seed)).toBe(
      0,
    );
    const halfwayIn = {
      x: spawn.x + renderConfig.customers.enterScaleDistance / 2,
      z: spawn.z,
      phase: 'walking' as const,
    };
    expect(getCustomerEnterProgress(halfwayIn, seed)).toBeCloseTo(0.5, 3);

    // Queue positions are well past the entry band and fully scaled.
    const slot = getQueueSlot(0);
    expect(getCustomerEnterProgress({ ...slot, phase: 'waiting' }, seed)).toBe(
      1,
    );
    expect(getCustomerEnterProgress({ ...slot, phase: 'leaving' }, seed)).toBe(
      1,
    );

    // Leaving customer reaches zero progress at exit; just before sim removal
    // it is already barely visible (no pop out of existence).
    expect(getCustomerEnterProgress({ ...exit, phase: 'leaving' }, seed)).toBe(
      0,
    );
    const nearExit = {
      x: exit.x - customersConfig.arriveDistance,
      z: exit.z,
      phase: 'leaving' as const,
    };
    expect(getCustomerEnterProgress(nearExit, seed)).toBeLessThan(0.05);
  });

  it('scales cars down at either road end independent of travel direction', () => {
    const inset = trafficConfig.edgeInset;
    const roadSpan = { minX: -17, maxX: 17 };
    expect(getCarEdgeProgress({ x: roadSpan.minX + inset }, roadSpan)).toBe(0);
    expect(getCarEdgeProgress({ x: roadSpan.maxX - inset }, roadSpan)).toBe(0);
    expect(
      getCarEdgeProgress({ x: (roadSpan.minX + roadSpan.maxX) / 2 }, roadSpan),
    ).toBe(1);
  });

  it('scales the truck in on approach and out on the exit leg', () => {
    const away = {
      phase: 'away',
      routeLeg: 'approach',
      routeDistance: 0,
      x: 0,
    } as const;
    expect(getTruckManeuverEdgeProgress(away, 0)).toBe(0);

    const reversing = {
      phase: 'arriving',
      routeLeg: 'reverse',
      routeDistance: 2,
      x: 0,
    } as const;
    expect(getTruckManeuverEdgeProgress(reversing, 0)).toBe(1);
  });

  it('eases the enter scale so real shadows grow in without a handoff', () => {
    // Invisible actor: model (and its shadow map) collapses to nothing.
    expect(getEnterScale(0)).toBe(0);
    expect(getEnterScale(-1)).toBe(0);
    expect(getEnterScale(0.5)).toBeCloseTo(0.5, 5);
    // Fully grown: scale is exactly 1 so the shadow is unperturbed.
    expect(getEnterScale(1)).toBe(1);
    expect(getEnterScale(2)).toBe(1);
    // Eased and monotonic between the endpoints.
    let previous = getEnterScale(0);
    for (let progress = 0.05; progress < 1; progress += 0.05) {
      const next = getEnterScale(progress);
      expect(next).toBeGreaterThan(previous);
      previous = next;
    }
  });
});
