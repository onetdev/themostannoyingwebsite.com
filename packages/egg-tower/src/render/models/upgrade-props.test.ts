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
      purchases: {
        ...state.purchases,
        'cold-cellar': 1,
        well: 1,
        'dog-house': 1,
        pier: 1,
        'egg-storage': 1,
        'bread-storage': 2,
        'milk-storage': 1,
      },
    });
    expect(view.props.coldCellar.visible).toBe(true);
    expect(view.props.well.visible).toBe(true);
    expect(view.props.dogHouse.visible).toBe(true);
    expect(view.props.pier.visible).toBe(true);
    expect(view.props.eggStorage1.visible).toBe(true);
    expect(view.props.eggStorage2.visible).toBe(false);
    // Storage crates are cumulative: tier 2 shows both crates.
    expect(view.props.breadStorage1.visible).toBe(true);
    expect(view.props.breadStorage2.visible).toBe(true);
    expect(view.props.milkStorage1.visible).toBe(true);
    expect(view.props.milkStorage2.visible).toBe(false);
    world.dispose();
  });

  it('creates one shared prop set per world', () => {
    const world = createFarmWorld(null);
    const view = createUpgradeProps(world);
    expect(createUpgradeProps(world)).toBe(view);
    const state = createInitialState();
    syncUpgradeProps(view, state);
    expect(view.props.bushes.visible).toBe(true);
    expect(view.props.coldCellar.visible).toBe(false);
    world.dispose();
  });
});
