import {
  createInitialState,
  type GameState,
  type SimulationEvent,
} from '../game';
import { SfxDirector } from './director';
import type { SfxEvent } from './engine';

function collect() {
  const played: SfxEvent[] = [];
  let now = 0;
  const director = new SfxDirector(
    (event) => played.push(event),
    () => now,
  );
  return {
    director,
    played,
    advance: (seconds: number) => {
      now += seconds;
    },
  };
}

describe('SfxDirector', () => {
  it('maps a regular sale to sale and a star sale to star-sale', () => {
    const { director, played } = collect();
    const state = createInitialState();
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
    const { director, played } = collect();
    const state = createInitialState();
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
      transfer({ toTarget: 'silo', product: 'corn' }),
      transfer({ product: 'corn' }),
      transfer({ product: 'milk', toTarget: 'kitchen' }),
      transfer({ product: 'milk' }),
      transfer({ toTarget: 'trash' }),
      transfer({ toTarget: 'kitchen' }),
    ]);
    expect(played).toEqual([
      'silo-deposit',
      'corn-cut',
      'egg-transfer',
      'milk-collect',
      'trash-dump',
      'egg-transfer',
    ]);
  });

  it('maps purchase completions to specific building sounds', () => {
    const { director, played } = collect();
    const state = createInitialState();
    const purchase = (
      kind: Extract<SimulationEvent, { type: 'purchase-complete' }>['kind'],
      stationId: string,
    ): SimulationEvent => ({
      type: 'purchase-complete',
      stationId,
      kind,
    });
    director.process(state, { ...state, skyscraperLevel: 5 }, [
      purchase('barn-plot', 'barn-plot'),
      purchase('scythe', 'tool-scythe'),
      purchase('silo', 'silo'),
      purchase('bakery', 'bakery'),
      purchase('dairy', 'dairy'),
      purchase('plot', 'plot-1'),
      purchase('coop-hen', 'coop-0-hen'),
      purchase('automation', 'automation-autoCook'),
      purchase('skyscraper', 'skyscraper'),
      purchase('upgrade', 'upgrade-worker'),
    ]);
    expect(played).toEqual([
      'barn-build',
      'scythe-bought',
      'silo-unlock',
      'bakery-unlock',
      'dairy-unlock',
      'coop-unlock',
      'hen-bought',
      'employee-hired',
      'tower-topped',
      'speed-upgrade',
    ]);
  });

  it('throttles ambient stat deltas', () => {
    const { director, played, advance } = collect();
    const state = createInitialState();
    const next: GameState = {
      ...state,
      stats: { ...state.stats, eggsLaid: 3, eggsCooked: 2 },
    };
    director.process(state, next);
    director.process(next, {
      ...next,
      stats: { ...next.stats, eggsLaid: 4, eggsCooked: 3 },
    });
    expect(played).toEqual(['egg-lay', 'kitchen-cook']);
    advance(1);
    director.process(next, {
      ...next,
      stats: { ...next.stats, eggsLaid: 5 },
    });
    expect(played).toEqual(['egg-lay', 'kitchen-cook', 'egg-lay']);
  });

  it('emits transitions for angry customers, empty silo, day charge and game over', () => {
    const { director, played } = collect();
    const state = createInitialState();
    const customer = state.market.customers[0];
    if (!customer) {
      throw new Error('expected a starting customer');
    }
    const angry: GameState = {
      ...state,
      market: {
        ...state.market,
        customers: [{ ...customer, phase: 'leaving', leaveReason: 'angry' }],
      },
      buildings: {
        ...state.buildings,
        silo: { ...state.buildings.silo, built: true, corn: 0 },
      },
      accounting: {
        ...state.accounting,
        timer: 0.1,
        payrollUnpaid: true,
      },
      gameOver: true,
      elapsed: 10,
    };
    director.process(
      { ...state, accounting: { ...state.accounting, timer: 59.9 } },
      { ...angry, elapsed: 60 },
    );
    expect(played).toContain('customer-angry');
    expect(played).toContain('no-corn-alert');
    expect(played).toContain('day-charge');
    expect(played).toContain('payroll-unpaid');
    expect(played).toContain('game-over');
  });
});
