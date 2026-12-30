import { createInitialState, type GameState } from '#/game';
import {
  FARM_TAB_ITEMS,
  getBuildingItemStatus,
  hasActionableBuildingsTab,
  sortByItemStatus,
} from './item-status';
import { whole } from './whole';

describe('buildings item status', () => {
  it('marks farm rows purchasable, locked or complete from state', () => {
    const base = createInitialState();
    expect(getBuildingItemStatus(base, 'barn')).toBe('purchasable');
    expect(getBuildingItemStatus(base, 'cold-cellar')).toBe('locked');
    expect(getBuildingItemStatus(base, 'cattle-area')).toBe('locked');

    const built: GameState = {
      ...base,
      buildings: {
        ...base.buildings,
        barnBuilt: true,
        coldCellar: true,
        chickenArea: true,
        silo: { ...base.buildings.silo, built: true },
      },
      upgrades: { ...base.upgrades, coldCellar: 3, kitchen: 3 },
    };
    expect(getBuildingItemStatus(built, 'barn')).toBe('complete');
    expect(getBuildingItemStatus(built, 'cold-cellar')).toBe('complete');
  });

  it('sorts purchasable before locked before complete', () => {
    const base = createInitialState();
    const sorted = sortByItemStatus(
      FARM_TAB_ITEMS.map((key) => ({
        key,
        status: getBuildingItemStatus(base, key),
      })),
    );
    const rank = { purchasable: 0, locked: 1, complete: 2 } as const;
    const ranks = sorted.map((entry) => rank[entry.status]);
    expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
    expect(sorted[0]?.key).toBe('barn');
  });

  it('reports actionable tabs from affordable purchases', () => {
    const base = createInitialState();
    expect(hasActionableBuildingsTab(base, 'farm')).toBe(true);
    expect(hasActionableBuildingsTab(base, 'extras')).toBe(true);

    const broke: GameState = { ...base, coins: 0 };
    expect(hasActionableBuildingsTab(broke, 'farm')).toBe(false);
    expect(hasActionableBuildingsTab(broke, 'extras')).toBe(false);
    expect(hasActionableBuildingsTab(broke, 'structures')).toBe(false);
  });

  it('floors stock counts to whole numbers', () => {
    expect(whole(8.63279)).toBe(8);
    expect(whole(-1)).toBe(0);
  });
});
