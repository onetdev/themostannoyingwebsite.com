import { LAMP_POSTS } from '../../game';
import { createFarmWorld } from '../core/world';
import { createLamps, syncLamps } from './lamps';

const ALL_BUILT = Array.from({ length: LAMP_POSTS.length }, () => true);
const NONE_BUILT = Array.from({ length: LAMP_POSTS.length }, () => false);

describe('lamp posts', () => {
  it('creates one post per LAMP_POSTS entry, hidden until purchased', () => {
    const world = createFarmWorld(null);
    const lamps = createLamps(world);
    expect(lamps.posts).toHaveLength(8);
    expect(lamps.posts).toHaveLength(LAMP_POSTS.length);
    expect(lamps.posts.every((post) => !post.root.visible)).toBe(true);

    syncLamps(lamps, 0, NONE_BUILT);
    expect(lamps.posts.every((post) => !post.root.visible)).toBe(true);
    expect(lamps.posts.every((post) => !post.light.visible)).toBe(true);
    expect(lamps.posts.every((post) => post.light.intensity === 0)).toBe(true);
    world.dispose();
  });

  it('stands built posts unlit during the day', () => {
    const world = createFarmWorld(null);
    const lamps = createLamps(world);
    syncLamps(lamps, 0, ALL_BUILT);
    expect(lamps.posts.every((post) => post.root.visible)).toBe(true);
    expect(lamps.posts.every((post) => !post.head.visible)).toBe(true);
    expect(lamps.posts.every((post) => !post.halo.visible)).toBe(true);
    expect(lamps.posts.every((post) => !post.light.visible)).toBe(true);
    expect(lamps.posts.every((post) => post.light.intensity === 0)).toBe(true);
    world.dispose();
  });

  it('lights built posts only at night', () => {
    const world = createFarmWorld(null);
    const lamps = createLamps(world);
    syncLamps(lamps, 1, ALL_BUILT);
    expect(lamps.posts.every((post) => post.root.visible)).toBe(true);
    expect(lamps.posts.every((post) => post.head.visible)).toBe(true);
    expect(lamps.posts.every((post) => post.halo.visible)).toBe(true);
    expect(lamps.posts.every((post) => post.light.visible)).toBe(true);
    expect(lamps.posts.every((post) => post.light.intensity > 1)).toBe(true);

    // Nightness is clamped to 0..1.
    syncLamps(lamps, 0, ALL_BUILT);
    expect(lamps.posts.every((post) => post.light.intensity === 0)).toBe(true);
    world.dispose();
  });

  it('never lets the additive halo cast or receive shadows', () => {
    const world = createFarmWorld(null);
    const lamps = createLamps(world);
    for (const post of lamps.posts) {
      expect(post.halo.castShadow).toBe(false);
      expect(post.halo.receiveShadow).toBe(false);
      // The bulb head and the lamp post never cast shadows either.
      expect(post.head.castShadow).toBe(false);
    }
    world.dispose();
  });

  it('only renders and lights individually purchased posts', () => {
    const world = createFarmWorld(null);
    const lamps = createLamps(world);
    const purchased = [true, false, true, false, false, false, true, false];
    syncLamps(lamps, 1, purchased);

    lamps.posts.forEach((post, index) => {
      expect(post.root.visible).toBe(purchased[index]);
      expect(post.light.visible).toBe(purchased[index]);
      expect(post.head.visible).toBe(purchased[index]);
      expect(post.light.intensity > 1).toBe(purchased[index]);
      if (!purchased[index]) {
        expect(post.light.intensity).toBe(0);
      }
    });
    world.dispose();
  });
});
