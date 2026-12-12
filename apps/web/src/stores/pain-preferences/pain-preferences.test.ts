/**
 * @jest-environment jsdom
 */
import { usePainPreferencesStore } from './pain-preferences';
import { PUBLIC_PAIN_POINT_LIST } from './pain-preferences-schema';

/**
 * The defaults are a product decision: they define what a first-time visitor
 * sees on the experiment wall and the hero pain meter. Pin them so the set
 * cannot drift without an explicit edit here.
 */
const DEFAULT_ACTIVE_PUBLIC_FLAGS = [
  'clipboardMarker',
  'contentPaywall',
  'disableContextMenu',
  'exitPrompt',
  'historySpam',
  'mockChat',
  'pageTitle.inactiveArrayPaged',
  'promotions.oneByOne',
  'ratingDialog',
  'screensaver',
  'searchDelay',
  'wheelOfFortune',
];

describe('pain preference defaults', () => {
  it('activates the expected public experiments', () => {
    const { flags } = usePainPreferencesStore.getState();
    const active = PUBLIC_PAIN_POINT_LIST.filter((key) => flags[key]);

    expect([...active].sort()).toEqual([...DEFAULT_ACTIVE_PUBLIC_FLAGS].sort());
  });

  it('derives the public level from the same defaults', () => {
    const { publicLevel } = usePainPreferencesStore.getState();

    expect(publicLevel).toEqual({
      current: DEFAULT_ACTIVE_PUBLIC_FLAGS.length,
      max: PUBLIC_PAIN_POINT_LIST.length,
    });
  });
});
