/**
 * Copy shared by every experiment surface. Per-experiment labels and hints live
 * with the feature that owns them; this namespace only holds the generic chrome.
 */
export default {
  categories: {
    visualChaos: 'Visual Chaos',
    interactionSabotage: 'Interaction Sabotage',
    popupsAndOverlays: 'Popups & Overlays',
    browserHijacking: 'Browser Hijacking',
  },
  settings: {
    title: 'Optional pain points',
  },
  state: {
    on: 'Running',
    off: 'Off',
  },
  painLevels: {
    levelSettings: {
      clamps: {
        from_0: 'Innocent',
        from_10: "It's a bit odd, innit?",
        from_20: 'Mildly annoying',
        from_30: 'A wee bit cursed',
        from_40: 'Unsettling in a very specific way',
        from_50: 'Just the right amount',
        from_60: 'Higher-than-average tolerance',
        from_70: 'Stepping in dog excrement barefoot',
        from_80: 'Borderline masochistic',
        from_90: 'Nightmares? Subscribed.',
        from_100: 'Max Pain',
      },
    },
  },
};
