import { clockConfig, ufoConfig } from '#/config';
import { getCowSlotPosition, type UfoState } from '#/game';
import { createFarmWorld } from '../core/world';
import { createUfoView, syncUfo } from './ufo';
import { getUfoPose, ufoApproachVector } from './ufo-pose';

function ufo(overrides: Partial<UfoState> = {}): UfoState {
  return {
    id: 1,
    phase: 'arriving',
    phaseTimer: 0,
    x: 0,
    z: 0,
    targetCow: 1,
    abducted: false,
    ...overrides,
  };
}

describe('getUfoPose', () => {
  const target = { x: 4, z: -2 };

  it('glides in from off-island to the hover point above the cow', () => {
    const start = getUfoPose({
      ufo: ufo({ phase: 'arriving', phaseTimer: 0 }),
      target,
      elapsed: 0,
      willAbduct: true,
    });
    const approach = ufoApproachVector();
    expect(start.x).toBeCloseTo(target.x + approach.x);
    expect(start.z).toBeCloseTo(target.z + approach.z);
    expect(start.y).toBeGreaterThan(ufoConfig.altitude);
    expect(start.beam).toBe(0);
    expect(start.lift).toBe(0);
    expect(start.flying).toBe(true);

    const end = getUfoPose({
      ufo: ufo({
        phase: 'arriving',
        phaseTimer: ufoConfig.arriveSeconds,
      }),
      target,
      elapsed: 0,
      willAbduct: true,
    });
    expect(Math.abs(end.x - target.x)).toBeLessThan(0.1);
    expect(Math.abs(end.z - target.z)).toBeLessThan(0.1);
    expect(Math.abs(end.y - ufoConfig.altitude)).toBeLessThan(0.2);
  });

  it('ramps the beam and lifts the cow through the beam phase', () => {
    const early = getUfoPose({
      ufo: ufo({ phase: 'beaming', phaseTimer: 0.1 }),
      target,
      elapsed: 0,
      willAbduct: true,
    });
    const mid = getUfoPose({
      ufo: ufo({ phase: 'beaming', phaseTimer: ufoConfig.beamSeconds / 2 }),
      target,
      elapsed: 0,
      willAbduct: true,
    });
    const late = getUfoPose({
      ufo: ufo({
        phase: 'beaming',
        phaseTimer: ufoConfig.beamSeconds * 0.95,
      }),
      target,
      elapsed: 0,
      willAbduct: true,
    });
    expect(early.beam).toBeGreaterThan(0);
    expect(mid.beam).toBeGreaterThan(early.beam);
    expect(mid.lift).toBeGreaterThan(early.lift);
    expect(mid.lift).toBeGreaterThan(0.4);
    expect(mid.lift).toBeLessThan(0.6);
    expect(late.beam).toBeLessThan(mid.beam);
    expect(late.lift).toBeGreaterThan(0.9);
  });

  it('keeps the cow on the ground in god mode but still beams', () => {
    const pose = getUfoPose({
      ufo: ufo({ phase: 'beaming', phaseTimer: ufoConfig.beamSeconds / 2 }),
      target,
      elapsed: 0,
      willAbduct: false,
    });
    expect(pose.beam).toBeGreaterThan(0);
    expect(pose.lift).toBe(0);
  });

  it('climbs away off-island while leaving', () => {
    const start = getUfoPose({
      ufo: ufo({ phase: 'leaving', phaseTimer: 0 }),
      target,
      elapsed: 0,
      willAbduct: true,
    });
    const end = getUfoPose({
      ufo: ufo({
        phase: 'leaving',
        phaseTimer: ufoConfig.leaveSeconds,
        abducted: true,
      }),
      target,
      elapsed: 0,
      willAbduct: true,
    });
    const approach = ufoApproachVector();
    expect(end.x).toBeCloseTo(target.x + approach.x);
    expect(end.z).toBeCloseTo(target.z + approach.z);
    expect(end.y).toBeGreaterThan(start.y);
    expect(end.beam).toBe(0);
  });
});

describe('createUfoView / syncUfo', () => {
  it('stays hidden without a visit and shows the beam while abducting', () => {
    const world = createFarmWorld(null);
    const view = createUfoView(world);
    syncUfo(view, null, 0, false);
    expect(view.root.visible).toBe(false);
    expect(view.beam.visible).toBe(false);

    const target = getCowSlotPosition(1);
    syncUfo(
      view,
      ufo({
        phase: 'beaming',
        phaseTimer: ufoConfig.beamSeconds / 2,
        ...target,
      }),
      clockConfig.phases.dusk,
      false,
    );
    expect(view.root.visible).toBe(true);
    expect(view.beam.visible).toBe(true);
    expect(view.beamMaterial.opacity).toBeGreaterThan(0);
    expect(view.pose?.lift).toBeGreaterThan(0);

    syncUfo(
      view,
      ufo({
        phase: 'leaving',
        phaseTimer: ufoConfig.leaveSeconds / 2,
        ...target,
      }),
      clockConfig.phases.dusk,
      false,
    );
    expect(view.beam.visible).toBe(false);

    world.dispose();
  });
});
