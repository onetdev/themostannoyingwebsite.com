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
      marketing: 3,
    });
    expect(view.props.coldCellar.visible).toBe(true);
    expect(view.props.marketing.visible).toBe(true);
    expect(view.props.guardDog.visible).toBe(false);
    world.dispose();
  });
});
