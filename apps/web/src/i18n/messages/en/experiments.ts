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
};
