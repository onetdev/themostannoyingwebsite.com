import { createFarmWorld } from '../core/world';
import { createLamps, syncLamps } from './lamps';

describe('lamp posts', () => {
  it('glows warm light only at night', () => {
    const world = createFarmWorld(null);
    const lamps = createLamps(world);
    expect(lamps.posts.length).toBeGreaterThan(0);
    syncLamps(lamps, 0);
    expect(lamps.posts.every((post) => post.light.intensity === 0)).toBe(true);
    expect(lamps.posts.every((post) => !post.head.visible)).toBe(true);

    syncLamps(lamps, 1);
    expect(lamps.posts.every((post) => post.head.visible)).toBe(true);
    expect(lamps.posts.every((post) => post.light.intensity > 1)).toBe(true);
    world.dispose();
  });
});
