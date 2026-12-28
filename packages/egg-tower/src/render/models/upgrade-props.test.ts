import { createInitialState } from '#/game';
import { createFarmWorld } from '#/render/core/world';
import { createUpgradeProps, syncUpgradeProps } from './upgrade-props';

describe('upgrade props', () => {
  it('always shows the decor bushes and hides building props until built', () => {
    const world = createFarmWorld(null);
    const view = createUpgradeProps(world);
    const state = createInitialState();
    syncUpgradeProps(view, state);
    expect(view.props.bushes.visible).toBe(true);
    for (const [id, prop] of Object.entries(view.props)) {
      if (id === 'bushes') {
        continue;
      }
      expect(prop.visible).toBe(false);
    }

    syncUpgradeProps(view, {
      ...state,
      buildings: {
        ...state.buildings,
        coldCellar: true,
        wellBuilt: true,
        dogHouseBuilt: true,
        pierBuilt: true,
        eggStorage1: true,
        breadStorage2: true,
        milkStorage1: true,
      },
    });
    expect(view.props.coldCellar.visible).toBe(true);
    expect(view.props.well.visible).toBe(true);
    expect(view.props.dogHouse.visible).toBe(true);
    expect(view.props.pier.visible).toBe(true);
    expect(view.props.eggStorage1.visible).toBe(true);
    expect(view.props.eggStorage2.visible).toBe(false);
    expect(view.props.breadStorage1.visible).toBe(false);
    expect(view.props.breadStorage2.visible).toBe(true);
    expect(view.props.milkStorage1.visible).toBe(true);
    expect(view.props.milkStorage2.visible).toBe(false);
    world.dispose();
  });

  it('creates one shared prop set per world and ignores upgrade-only syncs', () => {
    const world = createFarmWorld(null);
    const view = createUpgradeProps(world);
    expect(createUpgradeProps(world)).toBe(view);
    expect(Object.keys(view.props).sort()).toEqual([
      'breadStorage1',
      'breadStorage2',
      'bushes',
      'coldCellar',
      'dogHouse',
      'eggStorage1',
      'eggStorage2',
      'milkStorage1',
      'milkStorage2',
      'pier',
      'well',
    ]);
    const state = createInitialState();
    syncUpgradeProps(view, state.upgrades);
    expect(view.props.bushes.visible).toBe(false);
    expect(view.props.coldCellar.visible).toBe(false);
    world.dispose();
  });
});
