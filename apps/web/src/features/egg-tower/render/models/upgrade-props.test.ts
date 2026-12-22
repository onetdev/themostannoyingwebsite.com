import { createInitialState } from '../../game';
import { createFarmWorld } from '../core/world';
import { createUpgradeProps, syncUpgradeProps } from './upgrade-props';

describe('upgrade props', () => {
  it('hides every prop until its upgrade track is bought', () => {
    const world = createFarmWorld(null);
    const view = createUpgradeProps(world);
    const state = createInitialState();
    syncUpgradeProps(view, state.upgrades);
    expect(Object.values(view.props).every((prop) => !prop.visible)).toBe(true);
    syncUpgradeProps(view, {
      ...state.upgrades,
      coldCellar: 2,
      bakery: 2,
    });
    expect(view.props.coldCellar.visible).toBe(true);
    expect(view.props.bakery.visible).toBe(true);
    expect(view.props.guardDog.visible).toBe(false);
    world.dispose();
  });

  it('keeps the five upgrade props without the retired marketing billboard', () => {
    const world = createFarmWorld(null);
    const view = createUpgradeProps(world);
    expect(Object.keys(view.props).sort()).toEqual([
      'bakery',
      'coldCellar',
      'dairy',
      'guardDog',
      'irrigation',
    ]);
    world.dispose();
  });
});
