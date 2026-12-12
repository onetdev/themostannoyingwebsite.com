export default {
  hero: {
    eyebrow: 'An archive of everything wrong with the web',
    title: 'The Most Annoying Website on the internet.',
    description:
      'We rebuilt the dark patterns, growth hacks, and hostile UX that real sites ship on purpose. Flip an experiment on and feel exactly how it works.',
    primaryCta: 'Start the tour',
    secondaryCta: 'Turn it all off',
    toast: {
      turnedOff:
        'Turned off {count, plural, one {# experiment} other {# experiments}}. The silence is suspicious.',
      alreadyOff: 'Everything is already off. Enjoy it while it lasts.',
    },
    meter: {
      label: 'Pain index',
      active: '{active} of {total} experiments running',
      percentage: '{percentage}%',
    },
    ticker: {
      label: 'Anti-pattern ticker',
      cookieBanners: 'Cookie banners',
      fakeUrgency: 'Fake urgency',
      newsletterModals: 'Newsletter modals',
      infiniteScroll: 'Infinite scroll',
      exitPrompts: 'Exit prompts',
      growthHacks: 'Growth hacks',
      stickyVideo: 'Sticky video',
      darkPatterns: 'Dark patterns',
    },
  },
  experiments: {
    title: 'The experiment wall',
    description:
      'Anti-features wired to the same switches as the settings page. Click a cell to enable it. Some need a search, a copy, or an exit attempt before they reveal themselves.',
    count: '{active}/{total} active',
    legend: 'Categories',
    note: 'Some experiments only show up when you interact, scroll, search, copy, or try to leave.',
    state: {
      on: 'Running',
      off: 'Off',
    },
    actions: {
      enableAll: 'All on',
      disableAll: 'All off',
    },
    categories: {
      visualChaos: 'Visual chaos',
      uiSabotage: 'UI sabotage',
      interruptions: 'Interruptions',
      browserHijacking: 'Browser hijacking',
    },
    inspector: {
      empty:
        'Hover or focus a cell to inspect it. Click to toggle. Every switch is stored locally, just like the settings page.',
      category: 'Category',
      status: 'Status',
    },
    items: {
      screensaver: {
        short: 'SCR',
      },
      deadPixel: {
        short: 'PXL',
      },
      possessedCursor: {
        short: 'CUR',
      },
      stickyVideo: {
        short: 'VID',
      },
      promotionsFlaps: {
        short: 'FLP',
      },
      promotionsOneByOne: {
        short: '1x1',
      },
      disableContextMenu: {
        short: 'RBT',
      },
      clipboardMarker: {
        short: 'CPY',
      },
      searchDelay: {
        short: 'SRC',
      },
      historySpam: {
        short: 'HST',
      },
      newsletterModal: {
        short: 'NWS',
      },
      wheelOfFortune: {
        short: 'WHL',
      },
      exitPrompt: {
        short: 'EXT',
      },
      contentPaywall: {
        short: 'PAY',
      },
      promotionsDetectAdblocker: {
        short: 'ADB',
      },
      mockChat: {
        short: 'CHT',
      },
      ratingDialog: {
        short: 'RAT',
      },
      pageTitleInactiveArrayPaged: {
        short: 'TTL',
      },
      notifications: {
        short: 'NTF',
      },
      achievementNotifications: {
        short: 'ACH',
      },
    },
  },
  experiences: {
    eyebrow: 'The experience district',
    title: 'More ways to waste your time',
    description:
      'The products, funnels, and side quests that turn the web into a full-time annoyance.',
    open: 'Open experience',
    categories: {
      growth: 'Growth machine',
      arcade: 'Arcade',
    },
    items: {
      dilf: {
        blurb:
          'A fake AI companion funnel that asks for everything and gives you a donut.',
      },
      onlySpams: {
        blurb:
          'The newsletter that never stops. Unsubscribing only makes it stronger.',
      },
      flaimAPhone: {
        blurb:
          'A rage-bait survey that asks you to destroy a phone for a prize that does not exist.',
      },
      plans: {
        blurb:
          'Premium AI subscriptions with no AI, no features, and a cancellation maze.',
      },
      eggTower: {
        blurb:
          'An engagement-bait mini game designed to keep you stacking instead of leaving.',
      },
      hotThings: {
        blurb: 'A trend feed that is always on fire and never actually useful.',
      },
      achievements: {
        blurb:
          'Gamified retention. Collect badges for enduring things you did not want to do.',
      },
    },
  },
  content: {
    title: 'Contentmaxxing',
    description:
      'Trending chaos, memes, random slop, and satires of how human existence keeps distilling itself into ever-purer enshittification.',
  },
  outro: {
    eyebrow: 'End of tour',
    title: 'You are now onboard. Now explore!',
    description:
      "Imagine that you are a kid again and I'm your friend inviting you to play. Let me grab your hand and follow me.",
    turnOnCta: 'Turn it all on',
    luckyCta: "I'm feeling lucky",
    toast: {
      turnedOn:
        'Turned on all {count, plural, one {# experiment} other {# experiments}}. Bold choice.',
      alreadyOn: 'Everything is already on. Bold choice.',
    },
  },
};
