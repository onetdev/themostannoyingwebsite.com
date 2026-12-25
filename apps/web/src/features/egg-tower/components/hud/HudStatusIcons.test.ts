jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

import { createInitialState } from '../../game';
import { deriveStatusFlags } from './HudStatusIcons';

describe('deriveStatusFlags', () => {
  it('reports no-wheat only while laying hens exist with an empty silo', () => {
    const base = createInitialState();
    expect(deriveStatusFlags(base)).toEqual([]);

    const withLayingHens = {
      ...base,
      coops: base.coops.map((coop, index) =>
        index === 0 ? { ...coop, unlocked: true, hens: 2 } : coop,
      ),
      buildings: {
        ...base.buildings,
        silo: { ...base.buildings.silo, wheat: 0 },
      },
    };
    expect(deriveStatusFlags(withLayingHens).map((f) => f.id)).toContain(
      'no-wheat',
    );
  });

  it('reports queue-full when waiting customers fill the queue', () => {
    const base = createInitialState();
    const full = {
      ...base,
      market: {
        ...base.market,
        customers: base.market.customers.concat(
          base.market.customers,
          base.market.customers,
          base.market.customers,
        ),
      },
    };
    expect(deriveStatusFlags(full).map((f) => f.id)).toContain('queue-full');
  });

  it('reports egg-storage-full when an unlocked coop is at egg capacity', () => {
    const base = createInitialState();
    const full = {
      ...base,
      coops: base.coops.map((coop, index) =>
        index === 0 ? { ...coop, unlocked: true, hens: 2, eggs: 6 } : coop,
      ),
    };
    expect(deriveStatusFlags(full).map((f) => f.id)).toContain(
      'egg-storage-full',
    );
  });

  it('reports truck-parking while parked or loading', () => {
    const base = createInitialState();
    const parked = {
      ...base,
      truck: { ...base.truck, phase: 'parked' as const },
    };
    expect(deriveStatusFlags(parked).map((f) => f.id)).toContain(
      'truck-parking',
    );
  });

  it('reports dairy-full when the built dairy storage is at capacity', () => {
    const base = createInitialState();
    const full = {
      ...base,
      buildings: {
        ...base.buildings,
        dairy: { ...base.buildings.dairy, built: true, milk: 14 },
      },
    };
    expect(deriveStatusFlags(full).map((f) => f.id)).toContain('dairy-full');
  });

  it('reports marketing-active with flashing only in the final 20%', () => {
    const base = createInitialState();
    const active = deriveStatusFlags({ ...base, marketingRemaining: 50 });
    expect(active.find((f) => f.id === 'marketing-active')?.flashes).toBe(
      false,
    );
    const ending = deriveStatusFlags({ ...base, marketingRemaining: 5 });
    expect(ending.find((f) => f.id === 'marketing-active')?.flashes).toBe(true);
  });
});
