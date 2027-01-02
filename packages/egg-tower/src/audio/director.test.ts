import {
  createInitialState,
  type GameState,
  type SimulationEvent,
} from '#/game';
import { SfxDirector } from './director';
import type { SfxEvent } from './sfx/types';

function collect() {
  const played: SfxEvent[] = [];
  let now = 0;
  const director = new SfxDirector(
    (event) => played.push(event),
    () => now,
  );
  // Start from a farm with wheat so the pre-built silo is not empty.
  const base = createInitialState();
  base.buildings.silo.wheat = 10;
  base.purchases['chicken-area'] = 1;
  const coop = base.coops[0];
  if (coop) {
    base.coops[0] = { ...coop, unlocked: true, hens: 2, eggs: 1 };
  }
  return {
    director,
    played,
    base,
    advance: (seconds: number) => {
      now += seconds;
    },
  };
}

describe('SfxDirector', () => {
  it('maps a regular sale to sale and a star sale to star-sale', () => {
    const { director, played, base: state } = collect();
    void state;
    const sale = (isStar: boolean): SimulationEvent => ({
      type: 'sale',
      gross: 10,
      wallet: 10,
      garnish: 0,
      x: 0,
      z: 7,
      isStar,
    });
    director.process(state, state, [sale(false), sale(true)]);
    expect(played).toEqual(['sale', 'star-sale']);
  });

  it('maps transfers to their activity sounds', () => {
    const { director, played, base: state } = collect();
    void state;
    const transfer = (
      patch: Partial<Extract<SimulationEvent, { type: 'egg-transfer' }>>,
    ): SimulationEvent => ({
      type: 'egg-transfer',
      from: { x: 0, z: 0 },
      to: { x: 1, z: 1 },
      toTarget: 'worker',
      count: 1,
      cooked: false,
      ...patch,
    });
    director.process(state, state, [
      transfer({ toTarget: 'silo', product: 'wheat' }),
      transfer({ product: 'wheat' }),
      transfer({ product: 'milk', toTarget: 'kitchen' }),
      transfer({ product: 'milk' }),
      transfer({ toTarget: 'trash' }),
      transfer({ toTarget: 'kitchen' }),
    ]);
    expect(played).toEqual([
      'silo-deposit',
      'wheat-cut',
      'egg-transfer',
      'milk-collect',
      'trash-dump',
      'egg-transfer',
    ]);
  });

  it('maps purchase completions to specific building sounds', () => {
    const { director, played, base: state } = collect();
    void state;
    const purchase = (
      kind: Extract<SimulationEvent, { type: 'purchase-complete' }>['kind'],
      stationId: string,
      purchaseId?: Extract<
        SimulationEvent,
        { type: 'purchase-complete' }
      >['purchaseId'],
    ): SimulationEvent => ({
      type: 'purchase-complete',
      kind,
      stationId,
      ...(purchaseId ? { purchaseId } : {}),
    });
    director.process(state, state, [
      purchase('barn-plot', 'barn-plot', 'barn'),
      purchase('scythe', 'tool-scythe', 'scythe'),
      purchase('silo', 'upgrade-silo', 'silo'),
      purchase('coop-hen', 'add-hen'),
      purchase('automation', 'automation-autoCollector'),
      purchase('data-center', 'data-center', 'data-center'),
      purchase('upgrade', 'upgrade-trash', 'trash'),
      purchase('well', 'well-irrigation', 'well'),
      purchase('request-truck', 'request-truck'),
      purchase('duck', 'duck', 'duck'),
      purchase('fish', 'fish', 'fish'),
    ]);
    expect(played).toEqual([
      'barn-build',
      'scythe-bought',
      'silo-unlock',
      'hen-bought',
      'employee-hired',
      'datacenter-block-built',
      'trash-upgrade',
      'well-built',
      'request-truck',
      'duck-bought',
      'fish-bought',
    ]);
  });

  it('plays the fish feeding splash on a pond-fed event', () => {
    const { director, played, base: state } = collect();
    director.process(state, state, [
      { type: 'pond-fed', x: 7.5, z: 18.5, count: 6 },
    ]);
    expect(played).toEqual(['fish-feed']);
  });

  it('plays the milestone chime when a loan milestone is reached', () => {
    const { director, played, base: state } = collect();
    director.process(state, state, [
      {
        type: 'loan-milestone',
        offerId: 'small',
        milestoneId: 'coopYard',
        remaining: 900,
      },
    ]);
    expect(played).toEqual(['achievement-unlock']);
  });

  it('plays the saucer arrival and abduction sounds', () => {
    const { director, played, base: prev } = collect();
    const ufo = {
      id: 1,
      phase: 'arriving' as const,
      phaseTimer: 0,
      x: -9.8,
      z: 8.35,
      targetCow: 1,
      abducted: false,
    };
    const next: GameState = { ...prev, ufo };
    director.process(prev, next);
    director.process(next, { ...next, ufo: { ...ufo, abducted: true } }, [
      { type: 'ufo-abducted', x: ufo.x, z: ufo.z, cowsLeft: 1 },
    ]);
    expect(played).toEqual(['ufo-arrive', 'ufo-abduct']);
  });

  it('throttles ambient stat deltas', () => {
    const { director, played, advance, base: prev } = collect();
    const next: GameState = {
      ...prev,
      stats: { ...prev.stats, eggsLaid: 4, eggsCooked: 3 },
    };
    director.process(prev, next);
    director.process(prev, { ...next, stats: { ...next.stats, eggsLaid: 8 } });
    advance(1);
    director.process(prev, { ...next, stats: { ...next.stats, eggsLaid: 12 } });
    expect(played).toEqual([
      'egg-lay',
      'kitchen-cook',
      'egg-lay',
      'kitchen-cook',
    ]);
  });

  it('alerts once when laying hens run out of wheat', () => {
    const { director, played, base: fed } = collect();
    const empty: GameState = {
      ...fed,
      buildings: {
        ...fed.buildings,
        silo: { ...fed.buildings.silo, wheat: 0 },
      },
    };
    director.process(fed, fed);
    director.process(fed, empty);
    director.process(empty, empty);
    expect(played).toEqual(['no-wheat-alert']);
  });
});
